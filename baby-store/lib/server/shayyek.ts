import crypto from 'node:crypto'
import { appSecret, db, nowSql, sqlToDate, tx } from './db'
import { ApiError } from './errors'
import { buildIndex, UNLIMITED } from './catalog'
import { getSetting, siteUrl } from './settings'
import type { OrderStatus, PaymentStatus } from '../shared/constants'

// ربط منصة «شيّك»: كل حدث طلب يُحفظ في جدول webhook_deliveries داخل معاملة الطلب نفسها، ثم يُرسل من الخادم بعدها.
// فلا يضيع حدث إن تعطلت الشبكة، ولا يتعطل طلب العميل إن تعطلت المنصة. لا تُرسل أي بيانات شخصية.
export const SHAYYEK_URL = 'https://shayyek.sa/webhooks/store'
const KEY = 'shayyek_api_key'
const MIN = 60_000
/** فواصل الإعادة: دقيقة، 5 دقائق، 30 دقيقة، ساعتان، ثم كل ساعتين حتى 24 ساعة من أول محاولة. الفحص كل 5 دقائق، فقد تتأخر الإعادة الأولى قليلاً */
const DELAYS = [1, 5, 30, 120]
const WINDOW = 24 * 60 * MIN
const TIMEOUT = 10_000
/** حجز الصف أثناء إرساله: إن توقف الخادم في المنتصف يُعاد بعد انتهائه */
const LEASE = 2 * MIN

export type ShayyekEvent = 'order.created' | 'order.updated' | 'order.deleted'
type ProductEvent = 'product.created' | 'product.updated' | 'product.deleted'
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
  // قد يكون المفتاح لحساب آخر في شيّك: تُرسل المنتجات كلها من جديد
  await db().prepare('DELETE FROM shayyek_products').run()
  // ما كان ينتظر الإعادة (بسبب مفتاح خاطئ مثلاً) يُجرَّب فوراً
  await db().prepare("UPDATE webhook_deliveries SET next_attempt_at=? WHERE status='pending'").run(nowSql())
}

/** إيقاف الربط: يُحذف المفتاح ولا تُرسل الأحداث المنتظرة */
export async function removeKey() {
  await tx(async () => {
    await db().prepare('DELETE FROM meta WHERE key=?').run(KEY)
    await db().prepare('DELETE FROM shayyek_products').run()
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
  discount: number; points_discount: number; shipping_fee: number; coupon_code: string | null; created_at: string
}

/** يحفظ حدثاً للإرسال. يُستدعى داخل معاملة تغيير الطلب (وقبل حذفه عند الحذف) */
export async function queueOrderEvent(event: ShayyekEvent, orderId: number): Promise<void> {
  if (!(await keySource())) return
  const d = db()
  // أعمدة محددة عمداً: لا تُقرأ بيانات العميل هنا أصلاً
  const o = await d.prepare('SELECT id, number, status, payment_status, total, currency, subtotal, discount, points_discount, shipping_fee, coupon_code, created_at FROM orders WHERE id=?').get<OrderPart>(orderId)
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
      discount: (o.discount + o.points_discount) / 100,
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

// ===== المنتجات =====

/**
 * يقارن منتجات المتجر بآخر ما أُرسل ويحفظ حدثاً لكل ما تغيّر (الاسم، السعر، الصورة، الرابط، الكمية، النشر، الحذف).
 * المقارنة تغطي كل أسباب التغيير (تعديل، استيراد، طلب، انتهاء حجز، عرض مؤقت) دون ربط كل واحد منها على حدة.
 */
export async function syncProducts(): Promise<number> {
  if (!(await keySource())) return 0
  // المعاملة تحمل قفل الكتابة: لا تُقرأ حالة قديمة ثم تُحفظ بعد الأحدث
  return tx(async () => {
    const d = db()
    const { currency } = await getSetting('store')
    const base = siteUrl()
    const link = (path: string) => (base.startsWith('https://') ? base + path : null)
    const sent = new Map((await d.prepare('SELECT product_id, hash FROM shayyek_products').all<{ product_id: number; hash: string }>()).map((r) => [r.product_id, r.hash]))
    const existing = new Set((await d.prepare('SELECT id FROM products').all<{ id: number }>()).map((r) => r.id))
    let n = 0
    const push = async (event: ProductEvent, id: number, product: Record<string, unknown>) => {
      const hash = crypto.createHash('sha256').update(JSON.stringify(product)).digest('base64url')
      if (event !== 'product.deleted' && sent.get(id) === hash) return
      const eventId = crypto.randomUUID()
      const now = new Date()
      // الأحدث يغني عن سابقه الذي لم يُجرَّب إرساله بعد
      await d.prepare("DELETE FROM webhook_deliveries WHERE product_id=? AND status='pending' AND attempts=0").run(id)
      await d
        .prepare('INSERT INTO webhook_deliveries(event_id,event,product_id,order_number,payload,next_attempt_at,created_at) VALUES(?,?,?,?,?,?,?)')
        .run(eventId, event, id, '', JSON.stringify({ event, event_id: eventId, occurred_at: iso(now), product }), nowSql(now), nowSql(now))
      if (event === 'product.deleted') await d.prepare('DELETE FROM shayyek_products WHERE product_id=?').run(id)
      else await d.prepare('INSERT INTO shayyek_products(product_id,hash) VALUES(?,?) ON CONFLICT(product_id) DO UPDATE SET hash=excluded.hash').run(id, hash)
      n++
    }
    const { items, byId } = await buildIndex()
    for (const { card, availableQty } of items) {
      const image = card.images[0]?.url
      await push(sent.has(card.id) ? 'product.updated' : 'product.created', card.id, {
        id: String(card.id),
        name: card.name.slice(0, 200),
        url: link(`/product/${encodeURIComponent(card.slug)}`),
        image_url: image ? (image.startsWith('https://') ? image : link(image)) : null,
        price: card.price / 100,
        currency: currency.code,
        quantity: availableQty >= UNLIMITED ? null : availableQty,
        in_stock: availableQty > 0,
        status: 'active',
      })
    }
    for (const id of sent.keys()) {
      if (byId.has(id)) continue
      // غير المنشور لا تفتح صفحته: يُعد غير متوفر حتى تنتبه له الحملات
      if (existing.has(id)) await push('product.updated', id, { id: String(id), in_stock: false, status: 'hidden' })
      else await push('product.deleted', id, { id: String(id) })
    }
    return n
  })
}

/** يعيد إرسال كل المنتجات المنشورة */
export async function resendProducts(): Promise<number> {
  if (!(await keySource())) throw new ApiError(400, 'أدخل المفتاح واحفظه أولاً')
  await db().prepare("UPDATE shayyek_products SET hash=''").run()
  return syncProducts()
}

export type ProductSync = { synced: number; pending: number; problem: { http_status: number | null; result: string | null } | null }

export async function productSync(): Promise<ProductSync> {
  const d = db()
  const c = await d
    .prepare(
      `SELECT (SELECT COUNT(*) FROM shayyek_products s JOIN products p ON p.id=s.product_id AND p.status='published'
                WHERE s.hash<>'' AND NOT EXISTS (SELECT 1 FROM webhook_deliveries w WHERE w.product_id=s.product_id AND w.status='pending')) AS synced,
              (SELECT COUNT(DISTINCT product_id) FROM webhook_deliveries WHERE product_id IS NOT NULL AND status='pending') AS pending`,
    )
    .get<{ synced: number; pending: number }>()
  const problem = await d
    .prepare("SELECT http_status, result FROM webhook_deliveries WHERE product_id IS NOT NULL AND status='pending' AND attempts>0 AND result IS NOT NULL ORDER BY last_attempt_at DESC LIMIT 1")
    .get<NonNullable<ProductSync['problem']>>()
  return { ...c!, problem: problem ?? null }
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

type Claimed = { id: number; product_id: number | null; payload: string; attempts: number; first_attempt_at: string }

/** يحجز أقدم حدث حان وقته. أحداث الطلب الواحد (والمنتج الواحد) تُرسل بترتيبها حتى لا تصل حالة قديمة بعد الأحدث، والطلبات قبل المنتجات */
function claim(): Promise<Claimed | undefined> {
  const now = new Date()
  return db()
    .prepare(
      `UPDATE webhook_deliveries SET attempts=attempts+1, last_attempt_at=?, first_attempt_at=COALESCE(first_attempt_at,?), next_attempt_at=?
       WHERE id=(SELECT w.id FROM webhook_deliveries w WHERE w.status='pending' AND w.next_attempt_at<=?
         AND NOT EXISTS (SELECT 1 FROM webhook_deliveries p WHERE (p.order_id=w.order_id OR p.product_id=w.product_id) AND p.status='pending' AND p.id<w.id)
         ORDER BY (w.product_id IS NOT NULL), w.next_attempt_at, w.id LIMIT 1 FOR UPDATE SKIP LOCKED)
       RETURNING id, product_id, payload, attempts, first_attempt_at`,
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
    // منتج تعذر إرساله نهائياً: تُنسى بصمته ليُعاد إرساله في المزامنة التالية
    if (over && !r.ok && w.product_id) await db().prepare("UPDATE shayyek_products SET hash='' WHERE product_id=?").run(w.product_id)
    n++
  }
  return n
}

/** للاستدعاء بعد الرد على المتصفح: لا يرمي أخطاء، وما لم يُرسل تلتقطه المهمة الدورية */
export async function deliverQuietly() {
  await syncProducts().catch((e) => console.error('[shayyek] products', e))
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
    .prepare('SELECT id, event, order_id, order_number, status, attempts, http_status, result, next_attempt_at, last_attempt_at, created_at FROM webhook_deliveries WHERE product_id IS NULL ORDER BY COALESCE(last_attempt_at,created_at) DESC, id DESC LIMIT 20')
    .all<DeliveryRow>()
}

/** يُحتفظ بسجل آخر 30 يوماً */
export async function cleanupDeliveries() {
  await db().prepare("DELETE FROM webhook_deliveries WHERE status<>'pending' AND created_at < datetime('now','-30 days')").run()
}
