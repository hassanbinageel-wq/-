import { db, nowSql, parseJson, tx } from './db'
import { bundleAvailability, getProductRow, getVariants, simpleAvailable, variantAvailable } from './catalog'
import { computeQuote } from './pricing'
import { getSetting, siteUrl } from './settings'
import { getPublishedAppearance } from './appearance'
import { randomToken } from './security'
import { ApiError } from './errors'
import { validatePhone, waLink } from '../shared/phone'
import { formatMoneyText } from '../shared/money'
import type { CartLineInput, CartLineSnapshot } from '../shared/types'

// متابعة العملاء: من ينتظر توفر منتج، ومن كتب رقمه في صفحة الطلب ولم يكمله.
// الرسائل يرسلها المالك بنفسه عبر واتساب. هذه الأرقام لا تُرسل إلى أي منصة خارجية وتُحذف تلقائياً بعد مدة.

const KEEP_ALERT_DAYS = 180
const KEEP_CART_DAYS = 30
/** من رُوسل ثم عاد وترك سلته بعد هذه المدة يظهر للمالك من جديد */
const RENEW_CART_DAYS = 3

const origin = () => siteUrl()
const fill = (body: string, vars: Record<string, string>) => body.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? vars[k] : all)).replace(/ +(?=\n|،|$)/g, '').replace(/ {2,}/g, ' ').trim()
const storeName = async () => (await getPublishedAppearance()).brand.name

// ===== أعلمني إذا توفّر =====

async function availability(productId: number, variantId: number | null): Promise<number> {
  const p = await getProductRow(productId)
  if (!p || p.status !== 'published') return 0
  if (p.type === 'bundle') return p.manual_availability === 'in_stock' ? bundleAvailability(p.id) : 0
  if (p.type !== 'variable') return simpleAvailable(p)
  const vs = (await getVariants(p.id)).filter((v) => v.active && (!variantId || v.id === variantId))
  return vs.reduce((m, v) => Math.max(m, variantAvailable(p, v)), 0)
}

export async function addStockAlert(input: { productId: number; variantId: number | null; phoneCode: string; phone: string }): Promise<{ existing: boolean }> {
  if (!(await getSetting('followup')).alertsEnabled) throw new ApiError(400, 'التنبيه بالتوفر غير متاح حالياً')
  const ph = validatePhone(input.phoneCode, input.phone)
  if (!ph.ok) throw new ApiError(422, ph.error, 'FIELDS', { fieldErrors: { phone: ph.error } })
  const p = await getProductRow(input.productId)
  if (!p || p.status !== 'published') throw new ApiError(404, 'المنتج غير موجود')
  const variantId = p.type === 'variable' ? input.variantId : null
  if (variantId && !(await getVariants(p.id)).some((v) => v.id === variantId)) throw new ApiError(400, 'الخيار غير موجود')
  if ((await availability(p.id, variantId)) > 0) throw new ApiError(409, 'المنتج متوفر الآن، حدّث الصفحة لإضافته إلى السلة')
  const r = await db()
    .prepare(
      `INSERT INTO stock_alerts(product_id,variant_id,phone) VALUES(?,?,?)
       ON CONFLICT (product_id, COALESCE(variant_id,0), phone) WHERE contacted_at IS NULL DO NOTHING RETURNING id`,
    )
    .get(p.id, variantId, ph.intl)
  return { existing: !r }
}

export type AlertView = { id: number; productId: number; product: string; option: string; phone: string; available: number; createdAt: string; contactedAt: string | null; wa: string }

export async function listAlerts(): Promise<AlertView[]> {
  const rows = await db()
    .prepare(
      `SELECT s.id, s.product_id, s.variant_id, s.phone, s.created_at, s.contacted_at, p.name, p.slug,
        CONCAT_WS(' / ', NULLIF(v.option1,''), NULLIF(v.option2,''), NULLIF(v.option3,'')) AS option
       FROM stock_alerts s JOIN products p ON p.id=s.product_id LEFT JOIN variants v ON v.id=s.variant_id
       ORDER BY (s.contacted_at IS NOT NULL), s.id DESC LIMIT 300`,
    )
    .all<{ id: number; product_id: number; variant_id: number | null; phone: string; created_at: string; contacted_at: string | null; name: string; slug: string; option: string }>()
  const body = (await getSetting('followup')).alertMessage
  const store = await storeName()
  const seen = new Map<string, number>()
  const out: AlertView[] = []
  for (const r of rows) {
    const key = `${r.product_id}:${r.variant_id ?? 0}`
    if (!seen.has(key)) seen.set(key, await availability(r.product_id, r.variant_id))
    const text = fill(body, { product_name: r.option ? `${r.name} (${r.option})` : r.name, product_link: `${origin()}/product/${encodeURIComponent(r.slug)}`, store_name: store })
    out.push({ id: r.id, productId: r.product_id, product: r.name, option: r.option, phone: r.phone, available: seen.get(key)!, createdAt: r.created_at, contactedAt: r.contacted_at, wa: waLink(r.phone, text) })
  }
  // من توفر منتجه أولاً
  return out.sort((a, b) => Number(!!a.contactedAt) - Number(!!b.contactedAt) || Number(b.available > 0) - Number(a.available > 0))
}

// ===== السلة المتروكة =====

type CartRow = {
  id: number; ref: string; token: string; phone: string; name: string; lines: string; total: number; coupon: string | null
  contacted_at: string | null; order_id: number | null; order_number: string | null; created_at: string; updated_at: string
}

export async function saveCart(input: { ref: string; phoneCode: string; phone: string; name: string; lines: CartLineInput[]; coupon: string | null }) {
  if (!(await getSetting('followup')).cartsEnabled) return
  const ph = validatePhone(input.phoneCode, input.phone)
  if (!ph.ok) throw new ApiError(422, ph.error)
  const q = await computeQuote({ lines: input.lines, couponCode: input.coupon, phone: ph.intl })
  const ok = new Map(q.lines.filter((l) => l.ok).map((l) => [l.key, l]))
  const lines: CartLineSnapshot[] = input.lines.flatMap((l) => {
    const x = ok.get(l.key)
    return x ? [{ ...l, name: x.name, image: x.image, unitPrice: x.unitPrice, sku: x.sku, slug: x.slug, optionsText: x.options.map((o) => `${o.name}: ${o.value}`).join(' — ') }] : []
  })
  if (!lines.length) return
  const name = input.name.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 80)
  const renew = nowSql(new Date(Date.now() - RENEW_CART_DAYS * 864e5))
  await tx(async () => {
    const d = db()
    // سلة واحدة لكل رقم: الأحدث
    await d.prepare('DELETE FROM abandoned_carts WHERE phone=? AND ref<>? AND order_id IS NULL').run(ph.intl, input.ref)
    await d
      .prepare(
        `INSERT INTO abandoned_carts(ref,token,phone,name,lines,total,coupon,updated_at) VALUES(?,?,?,?,?,?,?,?)
         ON CONFLICT(ref) DO UPDATE SET phone=excluded.phone, name=excluded.name, lines=excluded.lines, total=excluded.total, coupon=excluded.coupon, updated_at=excluded.updated_at,
           notified=CASE WHEN abandoned_carts.contacted_at<? THEN 0 ELSE abandoned_carts.notified END,
           contacted_at=CASE WHEN abandoned_carts.contacted_at<? THEN NULL ELSE abandoned_carts.contacted_at END
         WHERE abandoned_carts.order_id IS NULL`,
      )
      .run(input.ref, randomToken(18), ph.intl, name, JSON.stringify(lines), q.total, q.coupon?.valid ? q.coupon.code : null, nowSql(), renew, renew)
  })
}

/** أكمل العميل طلبه: تُحذف سلته، ومن رُوسل قبلها يُحتسب عائداً بفضل التذكير */
export async function settleCarts(phone: string, orderId: number, number: string) {
  await db().prepare('DELETE FROM abandoned_carts WHERE phone=? AND contacted_at IS NULL AND order_id IS NULL').run(phone)
  await db().prepare("UPDATE abandoned_carts SET order_id=?, order_number=?, lines='[]' WHERE phone=? AND order_id IS NULL").run(orderId, number, phone)
}

/** محتوى السلة لرابط الاستعادة، بالأسعار الحالية وبلا أي بيانات شخصية */
export async function restoreCart(token: string): Promise<{ lines: CartLineSnapshot[]; coupon: string | null } | null> {
  const row = await db().prepare('SELECT lines, coupon FROM abandoned_carts WHERE token=? AND order_id IS NULL').get<{ lines: string; coupon: string | null }>(token)
  if (!row) return null
  const saved = parseJson<CartLineSnapshot[]>(row.lines, [])
  const q = await computeQuote({ lines: saved, couponCode: row.coupon })
  const price = new Map(q.lines.filter((l) => l.ok).map((l) => [l.key, l.unitPrice]))
  return { lines: saved.filter((l) => price.has(l.key)).map((l) => ({ ...l, unitPrice: price.get(l.key)! })), coupon: q.coupon?.valid ? row.coupon : null }
}

const ripeBefore = async () => nowSql(new Date(Date.now() - (await getSetting('followup')).cartDelayMinutes * 60000))

export type CartView = { id: number; name: string; phone: string; items: { name: string; qty: number; options: string }[]; total: number; updatedAt: string; contactedAt: string | null; orderId: number | null; orderNumber: string | null; wa: string }

export async function listCarts(): Promise<CartView[]> {
  const rows = await db()
    .prepare('SELECT * FROM abandoned_carts WHERE order_id IS NOT NULL OR contacted_at IS NOT NULL OR updated_at<=? ORDER BY (contacted_at IS NOT NULL), updated_at DESC LIMIT 200')
    .all<CartRow>(await ripeBefore())
  const body = (await getSetting('followup')).cartMessage
  const cur = (await getSetting('store')).currency
  const store = await storeName()
  return rows.map((r) => {
    const lines = parseJson<CartLineSnapshot[]>(r.lines, [])
    const text = fill(body, {
      customer_name: r.name.split(' ')[0] || '',
      items: lines.map((l) => `• ${l.name}${l.qty > 1 ? ` × ${l.qty}` : ''}`).join('\n'),
      total: formatMoneyText(r.total, cur),
      cart_link: `${origin()}/cart?restore=${r.token}`,
      store_name: store,
    })
    return {
      id: r.id, name: r.name, phone: r.phone, items: lines.map((l) => ({ name: l.name, qty: l.qty, options: l.optionsText })), total: r.total,
      updatedAt: r.updated_at, contactedAt: r.contacted_at, orderId: r.order_id, orderNumber: r.order_number, wa: waLink(r.phone, text),
    }
  })
}

// ===== مشترك =====

const TABLE = { alerts: 'stock_alerts', carts: 'abandoned_carts' } as const
export type FollowupKind = keyof typeof TABLE

export async function markContacted(kind: FollowupKind, id: number) {
  await db().prepare(`UPDATE ${TABLE[kind]} SET contacted_at=COALESCE(contacted_at, ?) WHERE id=?`).run(nowSql(), id)
}

export async function removeFollowup(kind: FollowupKind, id: number) {
  await db().prepare(`DELETE FROM ${TABLE[kind]} WHERE id=?`).run(id)
}

/** عدد من ينتظر رسالة من المالك الآن (لشارة القائمة) */
export async function followupCount(): Promise<number> {
  return (await db()
    .prepare('SELECT (SELECT COUNT(*) FROM stock_alerts WHERE contacted_at IS NULL AND ready_at IS NOT NULL) + (SELECT COUNT(*) FROM abandoned_carts WHERE contacted_at IS NULL AND order_id IS NULL AND updated_at<=?) AS n')
    .get<{ n: number }>(await ripeBefore()))!.n
}

const people = (n: number) => (n === 1 ? 'عميل واحد' : n === 2 ? 'عميلان' : n <= 10 ? `${n} عملاء` : `${n} عميلاً`)

/** مهمة دورية: تنبيه المالك بما توفر وبالسلات التي مضت مهلتها، وحذف الأرقام القديمة */
export async function sweepFollowup() {
  const d = db()
  const now = nowSql()
  const notify = (title: string, body: string, tab: string) =>
    d.prepare("INSERT INTO notifications(type,title,body,link,permission) VALUES('followup',?,?,?,'orders')").run(title, body, `/admin/followup?tab=${tab}`)
  const waiting = await d
    .prepare(
      `SELECT s.product_id, s.variant_id, p.name, COUNT(*) FILTER (WHERE s.ready_at IS NULL) AS fresh, COUNT(s.ready_at) AS ready
       FROM stock_alerts s JOIN products p ON p.id=s.product_id WHERE s.contacted_at IS NULL GROUP BY s.product_id, s.variant_id, p.name`,
    )
    .all<{ product_id: number; variant_id: number | null; name: string; fresh: number; ready: number }>()
  for (const w of waiting) {
    const on = (await availability(w.product_id, w.variant_id)) > 0
    if (on && w.fresh > 0) {
      const r = await d.prepare('UPDATE stock_alerts SET ready_at=? WHERE product_id=? AND COALESCE(variant_id,0)=? AND contacted_at IS NULL AND ready_at IS NULL').run(now, w.product_id, w.variant_id ?? 0)
      if (r.changes) await notify('توفّر منتج ينتظره عملاء', `«${w.name}» — ${people(r.changes)}`, 'alerts')
    } else if (!on && w.ready > 0) {
      await d.prepare('UPDATE stock_alerts SET ready_at=NULL WHERE product_id=? AND COALESCE(variant_id,0)=? AND contacted_at IS NULL').run(w.product_id, w.variant_id ?? 0)
    }
  }
  if ((await getSetting('followup')).cartsEnabled) {
    const r = await d.prepare('UPDATE abandoned_carts SET notified=1 WHERE notified=0 AND contacted_at IS NULL AND order_id IS NULL AND updated_at<=?').run(await ripeBefore())
    if (r.changes) await notify('سلة لم تكتمل', `بانتظار رسالتك: ${people(r.changes)}`, 'carts')
  }
  const ago = (days: number) => nowSql(new Date(Date.now() - days * 864e5))
  await d.prepare('DELETE FROM stock_alerts WHERE created_at<? OR contacted_at<?').run(ago(KEEP_ALERT_DAYS), ago(KEEP_CART_DAYS))
  await d.prepare('DELETE FROM abandoned_carts WHERE updated_at<?').run(ago(KEEP_CART_DAYS))
}

/** لا يُفشل العملية التي استدعته */
export async function sweepFollowupQuietly() {
  try {
    await sweepFollowup()
  } catch (e) {
    console.error('[followup]', e)
  }
}

/** حذف العميل يشمل أرقامه في هذه القوائم */
export async function forgetPhone(phone: string) {
  await db().prepare('DELETE FROM stock_alerts WHERE phone=?').run(phone)
  await db().prepare('DELETE FROM abandoned_carts WHERE phone=?').run(phone)
}

