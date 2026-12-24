import { db } from './db'

export type CostEntry = { productId: number; name: string; cost: number | null }

/** سعر الشراء برقم المنتج أو الخيار. الخيار بلا سعر خاص يأخذ سعر منتجه. null: لم يُكتب */
export async function costMap(skus: Iterable<string>): Promise<Map<string, CostEntry>> {
  const list = [...new Set(skus)]
  if (!list.length) return new Map()
  const q = list.map(() => '?').join(',')
  const rows = await db()
    .prepare(
      `SELECT sku, id "productId", name, cost FROM products WHERE sku IN (${q})
       UNION ALL SELECT v.sku, p.id, p.name, COALESCE(v.cost, p.cost) FROM variants v JOIN products p ON p.id=v.product_id WHERE v.sku IN (${q})`,
    )
    .all<CostEntry & { sku: string }>(...list, ...list)
  return new Map(rows.map((r) => [r.sku, r]))
}

type Item = { sku: string; components: { sku: string; qty: number }[] }

/** أرقام المنتجات التي تُكوّن تكلفة القطعة: مكونات المجموعة أو المنتج نفسه */
export const costParts = (i: Item) => (i.components.length ? i.components : [{ sku: i.sku, qty: 1 }])

/** سعر شراء القطعة الواحدة، و null إن نقص سعر أي جزء منها */
export function unitCost(i: Item, costs: Map<string, CostEntry>): number | null {
  let sum = 0
  for (const c of costParts(i)) {
    const cost = costs.get(c.sku)?.cost
    if (cost == null) return null
    sum += cost * c.qty
  }
  return sum
}
