import { db } from './db'
import { ApiError } from './errors'
import { getSetting } from './settings'
import { toLatinDigits } from '../shared/arabic'
import type { Actor } from './inventory'
import { formatMoney } from '../shared/money'

// رصيد العميل: نسبة من مشترياته تعود له خصماً في طلب قادم. سجل حركات لكل حساب، والرصيد مجموعها.
// الوحدة في عمود points هللة واحدة. يرتبط بالحساب (لا بالرقم) لأن أرقام الزوار غير مؤكدة.
// يُضاف رصيد الطلب بعد اكتماله وتأكيد دفعه، ويُسحب تلقائياً إن أُرجع أو استُرد مبلغه.

export type PointsRow = { id: number; points: number; kind: 'earn' | 'redeem' | 'return' | 'adjust' | 'welcome' | 'store'; order_number: string | null; note: string | null; user_name: string | null; created_at: string }

/** الرصيد يعمل إن كان يرجع من المشتريات أو يُهدى عند التسجيل */
export async function balanceOn(): Promise<boolean> {
  return (await getSetting('loyalty')).enabled || (await getSetting('welcome')).enabled
}

export async function pointsBalance(accountId: number): Promise<number> {
  return (await db().prepare('SELECT COALESCE(SUM(points),0) n FROM loyalty_points WHERE account_id=?').get<{ n: number }>(accountId))!.n
}

export async function pointsHistory(accountId: number, limit = 20): Promise<PointsRow[]> {
  return db().prepare('SELECT id, points, kind, order_number, note, user_name, created_at FROM loyalty_points WHERE account_id=? ORDER BY id DESC LIMIT ?').all<PointsRow>(accountId, limit)
}

/** ما يعود للعميل من مبلغ، بالهللات */
export const earnedPoints = (amount: number, percent: number) => Math.max(0, Math.floor((amount * percent) / 100))

/** ما يمكن خصمه: الرصيد كله، ودون تجاوز قيمة المنتجات */
export const redeemable = (balance: number, base: number) => Math.max(0, Math.min(balance, base))

type O = {
  id: number; number: string; account_id: number | null; status: string; payment_status: string
  subtotal: number; discount: number; points_discount: number; points_used: number; points_rate: number
}

/** ما يعود للعميل من طلب بعد خصم ما استُرد أو أُرجع منه */
export async function orderEarn(o: { id: number; subtotal: number; discount: number; points_discount: number; points_rate: number }): Promise<number> {
  const d = db()
  const refunded = (await d.prepare('SELECT COALESCE(SUM(amount),0) n FROM refunds WHERE order_id=?').get<{ n: number }>(o.id))!.n
  const returned = (await d.prepare('SELECT COALESCE(SUM(returned_qty*unit_price),0) n FROM order_items WHERE order_id=?').get<{ n: number }>(o.id))!.n
  return earnedPoints(o.subtotal - o.discount - o.points_discount - Math.max(refunded, returned), o.points_rate)
}

/** يطابق رصيد الطلب المكتسب مع حالته الحالية. آمن للاستدعاء بعد أي تغيير */
export async function syncOrderPoints(orderId: number): Promise<void> {
  const d = db()
  const o = await d.prepare('SELECT id, number, account_id, status, payment_status, subtotal, discount, points_discount, points_used, points_rate FROM orders WHERE id=? FOR UPDATE').get<O>(orderId)
  if (!o?.account_id) return
  const sum = async (kinds: string) =>
    (await d.prepare(`SELECT COALESCE(SUM(points),0) n FROM loyalty_points WHERE order_id=? AND kind IN (${kinds})`).get<{ n: number }>(o.id))!.n
  const add = (points: number, kind: PointsRow['kind']) =>
    d.prepare('INSERT INTO loyalty_points(account_id,order_id,order_number,points,kind) VALUES(?,?,?,?,?)').run(o.account_id, o.id, o.number, points, kind)

  let target = 0
  if (o.points_rate > 0 && o.status === 'completed' && ['paid', 'partially_refunded'].includes(o.payment_status)) {
    target = await orderEarn(o)
  }
  const diff = target - (await sum("'earn'"))
  if (diff) await add(diff, 'earn')

  // الطلب الملغي يعيد ما استُبدل فيه
  if (o.status === 'cancelled' && o.points_used > 0) {
    const open = -(await sum("'redeem','return'"))
    if (open > 0) await add(open, 'return')
  }
}

export async function redeemPoints(accountId: number, orderId: number, number: string, points: number) {
  await db().prepare("INSERT INTO loyalty_points(account_id,order_id,order_number,points,kind) VALUES(?,?,?,?,'redeem')").run(accountId, orderId, number, -points)
}

/** قبل حذف طلب لم يُسلَّم: يعود الرصيد المستخدم فيه. أما المكتمل فيبقى رصيده كما هو */
export async function releaseOrderPoints(orderId: number) {
  const d = db()
  const o = await d.prepare('SELECT account_id, number, status FROM orders WHERE id=?').get<{ account_id: number | null; number: string; status: string }>(orderId)
  if (!o?.account_id || !['pending', 'confirmed', 'preparing'].includes(o.status)) return
  const open = -(await d.prepare("SELECT COALESCE(SUM(points),0) n FROM loyalty_points WHERE order_id=? AND kind IN ('redeem','return')").get<{ n: number }>(orderId))!.n
  if (open > 0) await d.prepare("INSERT INTO loyalty_points(account_id,order_id,order_number,points,kind) VALUES(?,?,?,?,'return')").run(o.account_id, orderId, o.number, open)
}

export async function adjustPoints(accountId: number, points: number, note: string, actor: Actor): Promise<number> {
  if (!(await db().prepare('SELECT id FROM customer_accounts WHERE id=? FOR UPDATE').get(accountId))) throw new ApiError(404, 'الحساب غير موجود')
  const balance = await pointsBalance(accountId)
  if (balance + points < 0) throw new ApiError(400, `رصيد العميل ${formatMoney(balance, (await getSetting('store')).currency)} فقط`)
  await db().prepare("INSERT INTO loyalty_points(account_id,points,kind,note,user_name) VALUES(?,?,'adjust',?,?)").run(accountId, points, note || null, actor?.name ?? null)
  return balance + points
}

/** اشترى من المحل واستخدم رصيده */
export async function spendInStore(accountId: number, amount: number, note: string, actor: Actor): Promise<number> {
  if (!(await db().prepare('SELECT id FROM customer_accounts WHERE id=? FOR UPDATE').get(accountId))) throw new ApiError(404, 'الحساب غير موجود')
  const balance = await pointsBalance(accountId)
  if (amount > balance) throw new ApiError(400, `رصيد العميل ${formatMoney(balance, (await getSetting('store')).currency)} فقط`)
  await db().prepare("INSERT INTO loyalty_points(account_id,points,kind,note,user_name) VALUES(?,?,'store',?,?)").run(accountId, -amount, note || null, actor?.name ?? null)
  return balance - amount
}

/** آخر استخدامات الرصيد في المحل */
export async function storeSpends(limit = 50) {
  return db()
    .prepare(
      `SELECT l.id, -l.points amount, l.created_at AS "at", l.note, l.user_name, a.name, a.phone, (SELECT id FROM customers c WHERE c.phone=a.phone) customer_id
       FROM loyalty_points l JOIN customer_accounts a ON a.id=l.account_id WHERE l.kind='store' ORDER BY l.id DESC LIMIT ?`,
    )
    .all<{ id: number; amount: number; at: string; note: string | null; user_name: string | null; name: string; phone: string; customer_id: number | null }>(limit)
}

export async function loyaltyStats() {
  return (await db()
    .prepare(
      `SELECT COALESCE(SUM(points),0) balance, COALESCE(-SUM(CASE WHEN kind IN ('redeem','return','store') THEN points ELSE 0 END),0) used,
        COUNT(DISTINCT account_id) accounts FROM loyalty_points`,
    )
    .get<{ balance: number; used: number; accounts: number }>())!
}

/** الأعلى رصيداً، أو نتائج البحث بالاسم أو الجوال (ومنهم من سجل ولم يطلب بعد) */
export async function topAccounts(q = '', limit = 20) {
  const raw = toLatinDigits(q.trim())
  const digits = /^[\d\s+()-]+$/.test(raw) ? raw.replace(/\D/g, '').replace(/^0+/, '') : ''
  if (raw) {
    return db()
      .prepare(
        `SELECT a.id, a.name, a.phone, (SELECT COALESCE(SUM(points),0) FROM loyalty_points l WHERE l.account_id=a.id) balance, (SELECT id FROM customers c WHERE c.phone=a.phone) customer_id
         FROM customer_accounts a WHERE a.name ILIKE ? ${digits ? 'OR a.phone LIKE ?' : ''} ORDER BY balance DESC LIMIT ?`,
      )
      .all<{ id: number; name: string; phone: string; balance: number; customer_id: number | null }>(...[`%${raw}%`, ...(digits ? [`%${digits}%`] : []), limit])
  }
  return db()
    .prepare(
      `SELECT a.id, a.name, a.phone, SUM(l.points) balance, (SELECT id FROM customers c WHERE c.phone=a.phone) customer_id
       FROM loyalty_points l JOIN customer_accounts a ON a.id=l.account_id GROUP BY a.id, a.name, a.phone HAVING SUM(l.points)<>0 ORDER BY balance DESC LIMIT ?`,
    )
    .all<{ id: number; name: string; phone: string; balance: number; customer_id: number | null }>(limit)
}

export type CustomerPerks = {
  /** taken_at: يوم اكتمل طلبها (أخذها). shipped_at: خرجت له ولم يستلمها بعد */
  gifts: { id: number; order_id: number; number: string; name: string; image: string | null; taken: boolean; taken_at: string | null; shipped_at: string | null }[]
  /** null: ليس له حساب، فلا رصيد له. pending: يُضاف بعد اكتمال طلباته ودفعها */
  points: { accountId: number; balance: number; used: number; pending: number; store: { id: number; amount: number; at: string; note: string | null; by: string | null }[] } | null
  enabled: boolean
}

/** ما أخذه العميل من المتجر: هدايا طلباته ورصيده. يُعرف برقمه */
export async function customerPerks(phone: string): Promise<CustomerPerks> {
  const d = db()
  const gifts = await d
    .prepare(
      `SELECT i.id, o.id order_id, o.number, i.name, i.image, o.status, o.completed_at, o.shipped_at FROM order_items i JOIN orders o ON o.id=i.order_id
       WHERE i.product_type='gift' AND o.customer_phone=? AND o.status<>'cancelled' ORDER BY o.id DESC`,
    )
    .all<{ id: number; order_id: number; number: string; name: string; image: string | null; status: string; completed_at: string | null; shipped_at: string | null }>(phone)
  // حسابه برقمه، أو الحساب الذي طلب منه إن كتب في الطلب رقماً آخر
  const account =
    (await d.prepare('SELECT id FROM customer_accounts WHERE phone=?').get<{ id: number }>(phone)) ??
    (await d.prepare('SELECT a.id FROM orders o JOIN customer_accounts a ON a.id=o.account_id WHERE o.customer_phone=? ORDER BY o.id DESC LIMIT 1').get<{ id: number }>(phone))
  let points: CustomerPerks['points'] = null
  if (account) {
    const used = (await d.prepare("SELECT COALESCE(-SUM(points),0) n FROM loyalty_points WHERE account_id=? AND kind IN ('redeem','return','store')").get<{ n: number }>(account.id))!.n
    const open = await d
      .prepare(
        `SELECT id, subtotal, discount, points_discount, points_rate FROM orders WHERE account_id=? AND points_rate>0 AND status<>'cancelled' AND payment_status<>'refunded'
         AND NOT (status='completed' AND payment_status IN ('paid','partially_refunded'))`,
      )
      .all<{ id: number; subtotal: number; discount: number; points_discount: number; points_rate: number }>(account.id)
    const store = await d.prepare("SELECT id, -points amount, created_at \"at\", note, user_name \"by\" FROM loyalty_points WHERE account_id=? AND kind='store' ORDER BY id DESC LIMIT 10").all<{ id: number; amount: number; at: string; note: string | null; by: string | null }>(account.id)
    points = { accountId: account.id, store: store.map((s) => ({ ...s, amount: Number(s.amount) })), balance: Number(await pointsBalance(account.id)), used: Number(used), pending: (await Promise.all(open.map(orderEarn))).reduce((a, b) => a + b, 0) }
  }
  return {
    gifts: gifts.map(({ status, completed_at, shipped_at, ...g }) => ({
      ...g,
      name: g.name.replace(/^هدية: /, ''),
      taken: status === 'completed',
      taken_at: status === 'completed' ? completed_at : null,
      shipped_at: status === 'shipped' ? shipped_at : null,
    })),
    points,
    enabled: await balanceOn(),
  }
}

/** ملخص الرصيد لصفحة حساب العميل، أو null إن كانت الميزة متوقفة */
export async function accountPoints(accountId: number) {
  const s = await getSetting('loyalty')
  if (!(await balanceOn())) return null
  return { percent: s.enabled ? s.percent : 0, balance: await pointsBalance(accountId), history: await pointsHistory(accountId, 8) }
}

export type WelcomeSignup = { id: number; name: string; phone: string; email: string | null; created_at: string; gift: number; balance: number; orders: number; customer_id: number | null }

/** من سجلوا من نافذة الترحيب، الأحدث أولاً */
export async function welcomeSignups(limit = 200): Promise<{ total: number; given: number; ordered: number; rows: WelcomeSignup[] }> {
  const d = db()
  const sums = (await d
    .prepare(
      `SELECT COUNT(*) total, COALESCE(SUM((SELECT COALESCE(SUM(points),0) FROM loyalty_points l WHERE l.account_id=a.id AND l.kind='welcome')),0) given,
        COALESCE(SUM(CASE WHEN EXISTS (SELECT 1 FROM orders o WHERE o.account_id=a.id AND o.status<>'cancelled') THEN 1 ELSE 0 END),0) ordered
       FROM customer_accounts a WHERE a.source='popup'`,
    )
    .get<{ total: number; given: number; ordered: number }>())!
  const rows = await d
    .prepare(
      `SELECT a.id, a.name, a.phone, a.email, a.created_at, (SELECT id FROM customers c WHERE c.phone=a.phone) customer_id,
        (SELECT COALESCE(SUM(points),0) FROM loyalty_points l WHERE l.account_id=a.id AND l.kind='welcome') gift,
        (SELECT COALESCE(SUM(points),0) FROM loyalty_points l WHERE l.account_id=a.id) balance,
        (SELECT COUNT(*) FROM orders o WHERE o.account_id=a.id AND o.status<>'cancelled') orders
       FROM customer_accounts a WHERE a.source='popup' ORDER BY a.id DESC LIMIT ?`,
    )
    .all<WelcomeSignup>(limit)
  return { total: Number(sums.total), given: Number(sums.given), ordered: Number(sums.ordered), rows: rows.map((r) => ({ ...r, gift: Number(r.gift), balance: Number(r.balance), orders: Number(r.orders) })) }
}
