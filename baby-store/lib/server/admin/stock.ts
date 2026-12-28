import { db } from '../db'
import { getSetting } from '../settings'
import { normalizeArabic } from '../../shared/arabic'
import { saleActive } from '../catalog'

/** cost: سعر الشراء، null إن لم يُكتب. price: سعر البيع الحالي بعد التخفيض */
export type StockRow = { product_id: number; variant_id: number | null; name: string; sku: string; label: string | null; stock: number; threshold: number; cost: number | null; price: number; category_id: number | null; category: string | null; thumb: string | null }

/** أرصدة المنتجات والخيارات. المجموعات لا تُحسب لأن قطعها محسوبة في منتجاتها */
export async function stockRows(f: { q?: string; filter?: string; category?: string }, limit = 5000): Promise<StockRow[]> {
  const low = (await getSetting('inventory')).lowStockThreshold
  const q = normalizeArabic(f.q || '')
  // القسم: رقمه، أو none لما ليس له قسم
  const cat = f.category === 'none' ? 'AND category_id IS NULL' : Number(f.category) ? `AND category_id=${Math.trunc(Number(f.category))}` : ''
  const rows = await db()
    .prepare(
      `SELECT x.*, c.name category,
        (SELECT (CASE WHEN m.path LIKE 'static/%' THEN '/' || substr(m.path, 8) ELSE '/media/' || m.path END) || '-' || (m.sizes::jsonb->>0) || '.' || m.ext
          FROM product_images pi JOIN media m ON m.id=pi.media_id WHERE pi.product_id=x.product_id ORDER BY pi.sort LIMIT 1) thumb
       FROM (
        SELECT p.id product_id, p.category_id, NULL variant_id, p.name, p.sku, NULL AS label, p.stock, COALESCE(p.low_stock_threshold, ?) threshold, p.search_text,
          p.cost, p.price, p.sale_price, p.sale_starts_at, p.sale_ends_at
        FROM products p WHERE p.type='simple' AND p.track_stock=1 AND p.status<>'archived'
        UNION ALL
        SELECT p.id, p.category_id, v.id, p.name, v.sku, TRIM(COALESCE(v.option1,'') || ' ' || COALESCE(v.option2,'') || ' ' || COALESCE(v.option3,'')), v.stock, COALESCE(p.low_stock_threshold, ?), p.search_text || ' ' || lower(v.sku),
          COALESCE(v.cost, p.cost), COALESCE(v.price, p.price), CASE WHEN v.price IS NULL THEN p.sale_price ELSE v.sale_price END, p.sale_starts_at, p.sale_ends_at
        FROM variants v JOIN products p ON p.id=v.product_id WHERE p.type='variable' AND p.track_stock=1 AND p.status<>'archived' AND v.active=1
      ) x LEFT JOIN categories c ON c.id=x.category_id WHERE (? = '' OR x.search_text ILIKE ? OR x.sku ILIKE ?) ${cat} ${f.filter === 'low' ? 'AND stock <= threshold' : f.filter === 'out' ? 'AND stock <= 0' : ''}
      ORDER BY x.stock ASC, x.name, x.variant_id LIMIT ?`,
    )
    .all<StockRow & { search_text: string; sale_price: number | null; sale_starts_at: string | null; sale_ends_at: string | null }>(low, low, q, `%${q}%`, `%${(f.q || '').toUpperCase()}%`, limit)
  return rows.map(({ sale_price, sale_starts_at, sale_ends_at, price, search_text: _, ...r }) => ({
    ...r,
    price: sale_price != null && sale_price < price && saleActive({ sale_starts_at, sale_ends_at }) ? sale_price : price,
  }))
}

/** أقسام المتجر كما هي الآن بترتيبها، وعدد ما فيها من هذه الأرصدة. قسم المجموعات وحدها لا يظهر لأنها بلا رصيد */
export async function stockCategories(rows: StockRow[]) {
  const cats = await db()
    .prepare(
      `SELECT id, name FROM categories c WHERE NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id=c.id AND p.type='bundle')
        OR EXISTS (SELECT 1 FROM products p WHERE p.category_id=c.id AND p.type<>'bundle') ORDER BY sort, id`,
    )
    .all<{ id: number; name: string }>()
  const count = (id: number | null) => new Set(rows.filter((r) => r.category_id === id).map((r) => r.product_id)).size
  const list = cats.map((c) => ({ value: String(c.id), label: c.name, count: count(c.id) }))
  const none = count(null)
  return none ? [...list, { value: 'none', label: 'بدون قسم', count: none }] : list
}

/** الإجمالي: سعر الشراء الناقص لا يُحسب ويُذكر عدده، ولا يدخل بيعه في الربح */
export function stockTotals(rows: StockRow[]) {
  let qty = 0, cost = 0, value = 0, profit = 0, missing = 0
  for (const r of rows) {
    const n = Math.max(0, r.stock)
    qty += n
    value += n * r.price
    if (r.cost == null) missing++
    else {
      cost += n * r.cost
      profit += n * (r.price - r.cost)
    }
  }
  return { qty, cost, value, profit, missing }
}
