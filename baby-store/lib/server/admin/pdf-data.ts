import { db } from '../db'
import { getPublishedAppearance } from '../appearance'
import { getSetting } from '../settings'
import { vipThreshold } from '../customers'
import { saleActive } from '../catalog'
import { ApiError } from '../errors'
import { listAdminProducts, listCustomers, listOrders } from './queries'
import { stockRows, stockTotals } from './stock'
import { formatMoney } from '../../shared/money'
import { formatDate, formatDateTime } from '../../shared/dates'
import { formatIntl } from '../../shared/phone'
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from '../../shared/constants'
import type { PdfTable } from '../../shared/types'

export const PDF_KINDS = ['orders', 'customers', 'products', 'inventory'] as const
export type PdfKind = (typeof PDF_KINDS)[number]

// أكبر عدد أسطر في ملف واحد: يُبنى الملف في جهاز المالك
const MAX = 3000
const phone = (p: string) => `\u2066${formatIntl(p)}\u2069`
const ltr = (s: string) => `\u2066${s}\u2069`

/** جدول القسم كما هو مفلتر على الشاشة، بلا تقسيم صفحات */
export async function pdfTable(kind: PdfKind, f: Record<string, string>): Promise<PdfTable> {
  const store = await getSetting('store')
  const m = (c: number) => formatMoney(c, store.currency)
  const base = { store: (await getPublishedAppearance()).brand.name, date: formatDateTime(new Date(), store.timezone), notes: [] as string[] }
  const guard = (n: number) => {
    if (n > MAX) throw new ApiError(400, `القائمة أكبر من ${MAX} سطر. حدّد فترة أو فلتراً ثم صدّر`)
    if (!n) throw new ApiError(400, 'لا يوجد شيء للتصدير')
  }

  if (kind === 'orders') {
    const r = await listOrders({ q: f.q, status: f.status, payment: f.payment, from: f.from, to: f.to, flag: f.flag, page: 1, perPage: MAX })
    guard(r.total)
    const live = r.rows.filter((o) => o.status !== 'cancelled')
    if (live.length < r.rows.length) base.notes.push('الطلبات الملغاة غير محسوبة في الإجمالي')
    return {
      ...base,
      title: 'الطلبات',
      cols: [{ label: 'الطلب', w: 11 }, { label: 'التاريخ', w: 16 }, { label: 'العميل', w: 17 }, { label: 'الجوال', w: 18 }, { label: 'المدينة', w: 10 }, { label: 'المنتجات', w: 9 }, { label: 'الإجمالي', w: 12 }, { label: 'الحالة', w: 17 }],
      rows: r.rows.map((o) => [
        o.number, formatDate(o.created_at, store.timezone), o.customer_name, phone(o.customer_phone), o.customer_city || o.recipient_city || '—', String(o.items_count), m(o.total),
        o.status === 'cancelled' ? ORDER_STATUS_LABELS.cancelled : `${ORDER_STATUS_LABELS[o.status]} · ${PAYMENT_STATUS_LABELS[o.payment_status]}`,
      ]),
      total: ['الإجمالي', `${r.total} طلب`, '', '', '', '', m(live.reduce((a, o) => a + o.total, 0)), ''],
    }
  }
  if (kind === 'customers') {
    const vip = await vipThreshold()
    const only = f.show === 'vip' && !!vip
    const r = await listCustomers(f.q || '', 1, { vip: only ? vip : null, sort: only ? 'top' : f.sort, perPage: MAX })
    guard(r.total)
    return {
      ...base,
      title: only ? 'العملاء المميزون' : 'العملاء',
      cols: [{ label: 'العميل', w: 26 }, { label: 'الجوال', w: 20 }, { label: 'المدينة', w: 14 }, { label: 'الطلبات', w: 9 }, { label: 'مجموع المشتريات', w: 16 }, { label: 'آخر طلب', w: 17 }],
      rows: r.rows.map((c) => [c.name, phone(c.phone), c.city || '—', String(c.orders_count), m(c.orders_total), c.last_order_at ? formatDate(c.last_order_at, store.timezone) : '—']),
      total: ['الإجمالي', `${r.total} عميل`, '', String(r.rows.reduce((a, c) => a + Number(c.orders_count), 0)), m(r.rows.reduce((a, c) => a + Number(c.orders_total), 0)), ''],
    }
  }
  if (kind === 'products') {
    const r = await listAdminProducts({ q: f.q, status: f.status, category: Number(f.category) || undefined, type: f.type, stock: f.stock, sort: f.sort, page: 1, perPage: MAX })
    guard(r.total)
    const status: Record<string, string> = { published: 'منشور', draft: 'مسودة', archived: 'مؤرشف' }
    // المنتج بخيارات قد يأخذ أسعاره من خياراته
    const costs = new Map(
      (await db().prepare('SELECT product_id id, MIN(cost) lo, MAX(cost) hi FROM variants WHERE active=1 AND cost IS NOT NULL GROUP BY product_id').all<{ id: number; lo: number; hi: number }>()).map((x) => [x.id, x]),
    )
    const cost = (p: { id: number; cost: number | null }) => {
      const v = costs.get(p.id)
      return v && p.cost == null ? (v.lo === v.hi ? m(v.lo) : `${m(v.lo)} – ${m(v.hi)}`) : p.cost == null ? '—' : m(p.cost)
    }
    return {
      ...base,
      title: 'المنتجات',
      cols: [{ label: 'المنتج', w: 32 }, { label: 'الرقم', w: 15 }, { label: 'القسم', w: 15 }, { label: 'سعر الشراء', w: 12 }, { label: 'سعر البيع', w: 12 }, { label: 'المتوفر', w: 8 }, { label: 'الحالة', w: 9 }],
      rows: r.rows.map((p) => [
        p.name, ltr(p.sku), p.category_name || '—', cost(p), m(p.sale_price != null && p.sale_price < p.price && saleActive(p) ? p.sale_price : p.price),
        p.type === 'bundle' ? 'مجموعة' : p.track_stock ? String(p.stock_total) : 'غير محدود', status[p.status] || p.status,
      ]),
      total: ['الإجمالي', `${r.total} منتج`, '', '', '', '', ''],
    }
  }
  const rows = await stockRows(f, MAX + 1)
  guard(rows.length)
  const t = stockTotals(rows)
  if (t.missing) base.notes.push(`${t.missing === 1 ? 'منتج واحد' : t.missing === 2 ? 'منتجان' : `${t.missing} ${t.missing < 11 ? 'منتجات' : 'منتجاً'}`} بدون سعر شراء، وهي غير محسوبة في إجمالي الشراء والربح. أضف السعر من صفحة المنتج`)
  return {
    ...base,
    title: f.category ? `المخزون — ${f.category === 'none' ? 'بدون قسم' : rows[0].category}` : 'المخزون',
    cols: [{ label: 'المنتج', w: 28 }, { label: 'الرقم', w: 12 }, { label: 'العدد', w: 6 }, { label: 'سعر الشراء', w: 10 }, { label: 'سعر البيع', w: 10 }, { label: 'إجمالي الشراء', w: 12 }, { label: 'إجمالي البيع', w: 12 }, { label: 'الربح الصافي', w: 12 }],
    rows: rows.map((r) => {
      const n = Math.max(0, r.stock)
      return [r.label ? `${r.name} (${r.label})` : r.name, ltr(r.sku), String(r.stock), r.cost == null ? '—' : m(r.cost), m(r.price), r.cost == null ? '—' : m(n * r.cost), m(n * r.price), r.cost == null ? '—' : m(n * (r.price - r.cost))]
    }),
    total: ['الإجمالي', '', String(t.qty), '', '', t.missing === rows.length ? '—' : m(t.cost), m(t.value), t.missing === rows.length ? '—' : m(t.profit)],
  }
}
