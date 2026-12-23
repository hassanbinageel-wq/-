import { db, tx } from './db'
import { ApiError } from './errors'
import { forgetPhone } from './followup'
import { releaseOrderPoints } from './loyalty'
import { releaseLines, type Actor } from './inventory'
import { queueOrderEvent } from './shayyek'
import { hashPassword, rateLimit, verifyPassword } from './security'

// حذف الطلبات والعملاء نهائياً: للمالك فقط، وبكلمة سر مستقلة تُحفظ مشفّرة في جدول meta
// (لا تدخل في الإعدادات المرسلة للمتصفح ولا في النسخ الاحتياطية).
const KEY = 'delete_password'
const TRIES = 5
const WINDOW = 15 * 60

const stored = async () => (await db().prepare('SELECT value FROM meta WHERE key=?').get<{ value: string }>(KEY))?.value

export async function hasDeletePassword(): Promise<boolean> {
  return !!(await stored())
}

/** يحدّ المحاولات الخاطئة فقط: النجاح يصفّر العداد */
async function guarded(key: string, ok: () => Promise<boolean> | boolean, wrong: string) {
  const limit = await rateLimit(key, TRIES, WINDOW)
  if (!limit.ok) throw new ApiError(429, `محاولات خاطئة كثيرة. حاول بعد ${Math.ceil(limit.retryAfter / 60)} دقيقة`)
  if (!(await ok())) throw new ApiError(400, wrong)
  await db().prepare('DELETE FROM rate_limits WHERE key=?').run(key)
}

/** تعيين كلمة سر الحذف أو تغييرها يتطلب كلمة مرور حساب المالك */
export async function setDeletePassword(userId: number, accountPassword: string, next: string) {
  if (next.length < 6) throw new ApiError(400, 'كلمة سر الحذف يجب أن تكون 6 أحرف أو أرقام على الأقل')
  const row = await db().prepare('SELECT password_hash FROM admin_users WHERE id=?').get<{ password_hash: string }>(userId)
  await guarded(`delete-pw-set:${userId}`, () => !!row && verifyPassword(accountPassword, row.password_hash), 'كلمة مرور حسابك غير صحيحة')
  if (verifyPassword(next, row!.password_hash)) throw new ApiError(400, 'اختر كلمة سر للحذف مختلفة عن كلمة مرور حسابك')
  await db().prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(KEY, hashPassword(next))
}

export async function checkDeletePassword(userId: number, password: string) {
  const hash = await stored()
  if (!hash) throw new ApiError(400, 'عيّن كلمة سر الحذف أولاً من الإعدادات', 'NO_DELETE_PASSWORD')
  await guarded(`delete-pw:${userId}`, () => verifyPassword(password, hash), 'كلمة سر الحذف غير صحيحة')
}

type Deleted = { id: number; number: string; total: number }

export async function deleteOrders(ids: number[], actor: Actor): Promise<Deleted[]> {
  return tx(async () => {
    const d = db()
    const done: Deleted[] = []
    const customers = new Set<number>()
    for (const id of new Set(ids)) {
      const o = await d.prepare('SELECT id, number, total, status, customer_id FROM orders WHERE id=? FOR UPDATE').get<Deleted & { status: string; customer_id: number | null }>(id)
      if (!o) continue
      await queueOrderEvent('order.deleted', id)
      // ما لم يخرج من المتجر تعود كميته للمخزون، أما المشحون والمكتمل فقد سُلّم
      if (['pending', 'confirmed', 'preparing'].includes(o.status)) await releaseLines(id, 'order_delete', actor)
      await releaseOrderPoints(id)
      await d.prepare("UPDATE stock_movements SET order_id=NULL, note=CONCAT_WS(' — ', NULLIF(note,''), ?::text) WHERE order_id=?").run(`الطلب ${o.number} (محذوف)`, id)
      await d.prepare('DELETE FROM notifications WHERE link=?').run(`/admin/orders/${id}`)
      const files = await d.prepare('SELECT media_id FROM order_attachments WHERE order_id=?').all<{ media_id: number }>(id)
      await d.prepare('DELETE FROM orders WHERE id=?').run(id)
      for (const f of files) await d.prepare('DELETE FROM media WHERE id=?').run(f.media_id)
      if (o.customer_id) customers.add(o.customer_id)
      done.push({ id, number: o.number, total: o.total })
    }
    for (const c of customers) await d.prepare('UPDATE customers SET last_order_at=(SELECT MAX(created_at) FROM orders WHERE customer_id=?) WHERE id=?').run(c, c)
    return done
  })
}

/** يحذف سجل العميل وحسابه في المتجر. طلباته تبقى (ببياناتها) ما لم يُطلب حذفها معه */
export async function deleteCustomers(ids: number[], withOrders: boolean, actor: Actor): Promise<{ ids: number[]; orders: Deleted[] }> {
  return tx(async () => {
    const d = db()
    const done: number[] = []
    const orders: Deleted[] = []
    for (const id of new Set(ids)) {
      const c = await d.prepare('SELECT id, phone FROM customers WHERE id=?').get<{ id: number; phone: string }>(id)
      if (!c) continue
      if (withOrders) orders.push(...(await deleteOrders((await d.prepare('SELECT id FROM orders WHERE customer_id=?').all<{ id: number }>(id)).map((o) => o.id), actor)))
      else await d.prepare('UPDATE orders SET customer_id=NULL WHERE customer_id=?').run(id)
      await d.prepare('DELETE FROM customer_accounts WHERE phone=?').run(c.phone)
      await forgetPhone(c.phone)
      await d.prepare('DELETE FROM notifications WHERE link=?').run(`/admin/customers/${id}`)
      await d.prepare('DELETE FROM customers WHERE id=?').run(id)
      done.push(id)
    }
    return { ids: done, orders }
  })
}
