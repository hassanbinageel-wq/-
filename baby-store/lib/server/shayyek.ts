import crypto from 'node:crypto'
import { appSecret, db, nowSql, sqlToDate, tx } from './db'
import { ApiError } from './errors'
import type { OrderStatus, PaymentStatus } from '../shared/constants'

// ربط منصة «شيّك»: كل حدث طلب يُحفظ في جدول webhook_deliveries داخل معاملة الطلب نفسها، ثم يُرسل من الخادم بعدها.
// فلا يضيع حدث إن تعطلت الشبكة، ولا يتعطل طلب العميل إن تعطلت المنصة. لا تُرسل أي بيانات شخصية.
export const SHAYYEK_URL = 'https://shayyek.sa/webhooks/store'
const KEY = 'shayyek_api_key'
const MIN = 60_000
/** فواصل الإعادة: دقيقة، 5 دقائق، 30 دقيقة، ساعتان، ثم كل ساعتين حتى 24 ساعة من أول محاولة */
const DELAYS = [1, 5, 30, 120]
const WINDOW = 24 * 60 * MIN
const TIMEOUT = 10_000
/** حجز الصف أثناء إرساله: إن توقف الخادم في المنتصف يُعاد بعد انتهائه */
const LEASE = 2 * MIN

export type ShayyekEvent = 'order.created' | 'order.updated' | 'order.deleted'
export type ShayyekStatus = 'payment_pending' | 'under_review' | 'in_progress' | 'completed' | 'shipped' | 'delivering' | 'delivered' | 'canceled' | 'refunded'

// ===== المفتاح =====

const envKey = () => process.env.SHAYYEK_API_KEY?.trim() || null
const cipherKey = async () => crypto.createHash('sha256').update(`shayyek:${await appSecret()}`).digest()
const storedKey = async () => (await db().prepare('SELECT value FROM meta WHERE key=?').get<{ value: string }>(KEY))?.value

/** من أين يُقرأ المفتاح؟ متغير البيئة له الأولوية، ثم المحفوظ من لوحة التحكم */
export async function keySource(): Promise<'env' | 'panel' | null> {
  return envKey() ? 'env' : (await storedKey()) ? 'panel' : null
}

async function apiKey(): Promise<string | null> {
  const env = envKey()
  if (env) return env
  const v = await storedKey()
  if (!v) return null
  try {
    const [iv, tag, data] = v.split('.').map((x) => Buffer.from(x, 'base64url'))
    const d = crypto.createDecipheriv('aes-256-gcm', await cipherKey(), iv)
    d.setAuthTag(tag)
    return Buffer.concat([d.update(data), d.final()]).toString('utf8')
  } catch {
    console.error('[shayyek] تعذر فك تشفير المفتاح المحفوظ')
    return null
  }
}

/** يُحفظ مشفّراً في جدول meta: لا يُرسل للمتصفح ولا يدخل النسخ الاحتياطية */
export async function saveKey(raw: string) {
  const key = raw.trim()
  if (!/^[\x21-\x7e]{8,500}$/.test(key)) throw new ApiError(400, 'المفتاح غير صالح. انسخه كما هو من شيّك دون مسافات')
  const iv = crypto.randomBytes(12)
  const c = crypto.createCipheriv('aes-256-gcm', await cipherKey(), iv)
  const data = Buffer.concat([c.update(key, 'utf8'), c.final()])
  const value = [iv, c.getAuthTag(), data].map((b) => b.toString('base64url')).join('.')
  await db().prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(KEY, value)
  // ما كان ينتظر الإعادة (بسبب مفتاح خاطئ مثلاً) يُجرَّب فوراً
  await db().prepare("UPDATE webhook_deliveries SET next_attempt_at=? WHERE status='pending'").run(nowSql())
}

/** إيقاف الربط: يُحذف المفتاح ولا تُرسل الأحداث المنتظرة */
export async function removeKey() {
  await tx(async () => {
    await db().prepare('DELETE FROM meta WHERE key=?').run(KEY)
    if (!envKey()) await db().prepare("UPDATE webhook_deliveries SET status='failed', result='أُوقف الربط' WHERE status='pending'").run()
  })
}

// ===== البيانات =====

export function mapStatus(status: OrderStatus, payment: PaymentStatus): ShayyekStatus {
  if (payment === 'refunded') return 'refunded'
  if (status === 'cancelled') return 'canceled'
  if (status === 'completed') return 'completed'
  if (status === 'shipped') return 'shipped'
  if (status === 'confirmed' || status === 'preparing') return 'in_progress'
  return payment === 'awaiting_transfer' || payment === 'partially_paid' ? 'payment_pending' : 'under_review'
}

const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z')

type OrderPart = {
  id: number; number: string; status: OrderStatus; payment_status: PaymentStatus; total: number; currency: string; subtotal: number
  discount: number; shipping_fee: number; coupon_code: string | null; created_at: string
}

/** يحفظ حدثاً للإرسال. يُستدعى داخل معاملة تغيير الطلب (وقبل حذفه عند الحذف) */
export async function queueOrderEvent(event: ShayyekEvent, orderId: number): Promise<void> {
  if (!(await keySource())) return
  const d = db()
  // أعمدة محددة عمداً: لا تُقرأ بيانات العميل هنا أصلاً
  const o = await d.prepare('SELECT id, number, status, payment_status, total, currency, subtotal, discount, shipping_fee, coupon_code, created_at FROM orders WHERE id=?').get<OrderPart>(orderId)
  if (!o) return
  const items = await d.prepare('SELECT product_id, sku, name, qty, unit_price FROM order_items WHERE order_id=? ORDER BY id').all<{ product_id: number | null; sku: string; name: string; qty: number; unit_price: number }>(orderId)
  const eventId = crypto.randomUUID()
  const now = new Date()
  const payload = {
    event,
    event_id: eventId,
    occurred_at: iso(now),
    order: {
      id: String(o.id),
      number: o.number,
      status: mapStatus(o.status, o.payment_status),
      total: o.total / 100,
      currency: o.currency,
      subtotal: o.subtotal / 100,
      discount: o.discount / 100,
      shipping: o.shipping_fee / 100,
      tax: 0,
      coupon: o.coupon_code,
      created_at: iso(sqlToDate(o.created_at)!),
      items: items.map((i) => ({ product_id: String(i.product_id ?? i.sku), name: i.name, quantity: i.qty, price: i.unit_price / 100 })),
    },
  }
  await d
    .prepare('INSERT INTO webhook_deliveries(event_id,event,order_id,order_number,payload,next_attempt_at,created_at) VALUES(?,?,?,?,?,?,?)')
    .run(eventId, event, o.id, o.number, JSON.stringify(payload), nowSql(now), nowSql(now))
}

// ===== الإرسال =====

type Sent = { ok: boolean; status: number | null; result: string }

/** رسالة الخطأ من رد JSON إن وُجدت، وإلا النص كما هو */
function readable(text: string): string {
  try {
    const j = JSON.parse(text)
    const m = j?.error?.message ?? j?.message ?? j?.error
    return typeof m === 'string' ? m : text
  } catch {
    return text
  }
}

async function post(body: string, key: string): Promise<Sent> {
  try {
    const r = await fetch(SHAYYEK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body,
      redirect: 'manual', // لا يُرسل المفتاح إلى عنوان آخر
      signal: AbortSignal.timeout(TIMEOUT),
    })
    const text = readable(await r.text().catch(() => '')).split(key).join('***').replace(/\s+/g, ' ').trim().slice(0, 200)
    return { ok: r.status >= 200 && r.status < 300, status: r.status, result: text }
  } catch (e) {
    const slow = (e as Error).name === 'TimeoutError'
    return { ok: false, status: null, result: slow ? 'لم يصل رد خلال 10 ثوانٍ' : 'تعذر الاتصال بشيّك' }
  }
}

type Claimed = { id: number; payload: string; attempts: number; first_attempt_at: string }

/** يحجز أقدم حدث حان وقته. أحداث الطلب الواحد تُرسل بترتيبها حتى لا تصل حالة قديمة بعد الأحدث */
function claim(): Promise<Claimed | undefined> {
  const now = new Date()
  return db()
    .prepare(
      `UPDATE webhook_deliveries SET attempts=attempts+1, last_attempt_at=?, first_attempt_at=COALESCE(first_attempt_at,?), next_attempt_at=?
       WHERE id=(SELECT w.id FROM webhook_deliveries w WHERE w.status='pending' AND w.next_attempt_at<=?
         AND NOT EXISTS (SELECT 1 FROM webhook_deliveries p WHERE p.order_id=w.order_id AND p.status='pending' AND p.id<w.id)
         ORDER BY w.next_attempt_at, w.id LIMIT 1 FOR UPDATE SKIP LOCKED)
       RETURNING id, payload, attempts, first_attempt_at`,
    )
    .get<Claimed>(nowSql(now), nowSql(now), nowSql(new Date(now.getTime() + LEASE)), nowSql(now))
}

/** يرسل كل ما حان وقته. آمن للاستدعاء المتكرر والمتزامن */
export async function deliverDue(budgetMs = 20_000): Promise<number> {
  const key = await apiKey()
  if (!key) return 0
  const end = Date.now() + budgetMs
  let n = 0
  while (Date.now() < end) {
    const w = await claim()
    if (!w) break
    const r = await post(w.payload, key)
    const next = Date.now() + (DELAYS[w.attempts - 1] ?? DELAYS[DELAYS.length - 1]) * MIN
    const over = next > sqlToDate(w.first_attempt_at)!.getTime() + WINDOW
    await db()
      .prepare('UPDATE webhook_deliveries SET status=?, http_status=?, result=?, next_attempt_at=? WHERE id=?')
      .run(r.ok ? 'sent' : over ? 'failed' : 'pending', r.status, r.result, r.ok || over ? null : nowSql(new Date(next)), w.id)
    n++
  }
  return n
}

/** للاستدعاء بعد الرد على المتصفح: لا يرمي أخطاء، وما لم يُرسل تلتقطه المهمة الدورية */
export async function deliverQuietly() {
  await deliverDue().catch((e) => console.error('[shayyek]', e))
}

/** حدث تجريبي بطلب وهمي ثابت الرقم. لا يُعاد عند الفشل */
export async function sendTest(): Promise<Sent> {
  const key = await apiKey()
  if (!key) throw new ApiError(400, 'أدخل المفتاح واحفظه أولاً')
  const now = new Date()
  const eventId = crypto.randomUUID()
  const body = JSON.stringify({
    event: 'order.created',
    event_id: eventId,
    occurred_at: iso(now),
    order: {
      id: 'test', number: 'TEST', status: 'payment_pending', total: 1, currency: 'SAR', subtotal: 1, discount: 0, shipping: 0, tax: 0, coupon: null, created_at: iso(now),
      items: [{ product_id: 'test', name: 'طلب تجريبي لاختبار الربط', quantity: 1, price: 1 }],
    },
  })
  const r = await post(body, key)
  await db()
    .prepare('INSERT INTO webhook_deliveries(event_id,event,order_number,payload,status,attempts,http_status,result,first_attempt_at,last_attempt_at,created_at) VALUES(?,?,?,?,?,1,?,?,?,?,?)')
    .run(eventId, 'order.created', 'TEST', body, r.ok ? 'sent' : 'failed', r.status, r.result, nowSql(now), nowSql(now), nowSql(now))
  return r
}

export type DeliveryRow = {
  id: number; event: ShayyekEvent; order_id: number | null; order_number: string; status: 'pending' | 'sent' | 'failed'; attempts: number
  http_status: number | null; result: string | null; next_attempt_at: string | null; last_attempt_at: string | null; created_at: string
}

export function recentDeliveries(): Promise<DeliveryRow[]> {
  return db()
    .prepare('SELECT id, event, order_id, order_number, status, attempts, http_status, result, next_attempt_at, last_attempt_at, created_at FROM webhook_deliveries ORDER BY COALESCE(last_attempt_at,created_at) DESC, id DESC LIMIT 20')
    .all<DeliveryRow>()
}

/** يُحتفظ بسجل آخر 30 يوماً */
export async function cleanupDeliveries() {
  await db().prepare("DELETE FROM webhook_deliveries WHERE status<>'pending' AND created_at < datetime('now','-30 days')").run()
}
