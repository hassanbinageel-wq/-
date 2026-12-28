// اختبارات: سعر الشراء والأرباح
import { test, before } from 'node:test'
import assert from 'node:assert/strict'

process.env.PGLITE_DIR = 'memory://'

type M = {
  db: typeof import('../lib/server/db')
  products: typeof import('../lib/server/products')
  orders: typeof import('../lib/server/orders')
  settings: typeof import('../lib/server/settings')
  catalog: typeof import('../lib/server/catalog')
  view: typeof import('../lib/server/order-view')
  csv: typeof import('../lib/server/csv')
  stats: typeof import('../lib/server/admin/stats')
  profit: typeof import('../lib/server/admin/profit')
}
let m: M
const actor = { id: 1, name: 'مختبر' }
const ids = { oud: 0, sized: 0, set: 0, gift: 0, plain: 0 }
let v100 = 0
let n = 0
type Line = { productId: number; variantId?: number | null; qty?: number }

before(async () => {
  m = {
    db: await import('../lib/server/db'),
    products: await import('../lib/server/products'),
    orders: await import('../lib/server/orders'),
    settings: await import('../lib/server/settings'),
    catalog: await import('../lib/server/catalog'),
    view: await import('../lib/server/order-view'),
    csv: await import('../lib/server/csv'),
    stats: await import('../lib/server/admin/stats'),
    profit: await import('../lib/server/admin/profit'),
  }
  await (await import('../lib/server/appearance')).ensureAppearance()
  const base = { status: 'published' as const, trackStock: true, stock: 50 }
  ids.oud = await m.products.saveProduct({ ...base, type: 'simple', name: 'عطر عود', price: 10000, cost: 6177 }, actor)
  ids.gift = await m.products.saveProduct({ ...base, type: 'simple', name: 'عينة', price: 1000, cost: 300 }, actor)
  ids.plain = await m.products.saveProduct({ ...base, type: 'simple', name: 'كريم', price: 5000 }, actor)
  ids.sized = await m.products.saveProduct({
    ...base, type: 'variable', name: 'عطر بأحجام', price: 8000, cost: 4000,
    options: [{ name: 'الحجم', kind: 'size', values: [{ value: '50' }, { value: '100' }] }],
    variants: [{ options: ['50'], stock: 9, active: true }, { options: ['100'], price: 15000, cost: 7000, stock: 9, active: true }],
  }, actor)
  v100 = (await m.db.db().prepare("SELECT id FROM variants WHERE option1='100'").get<{ id: number }>())!.id
  ids.set = await m.products.saveProduct({
    type: 'bundle', name: 'مجموعة', status: 'published', price: 20000, cost: 1, trackStock: false,
    bundleItems: [{ productId: ids.oud, qty: 2 }, { productId: ids.sized, variantId: v100, qty: 1 }],
  }, actor)
  await m.db.db().prepare("INSERT INTO shipping_zones(name,country,cities,fee) VALUES('صنعاء','اليمن','[\"صنعاء\"]',1500)").run()
})

async function order(...lines: Line[]) {
  const input = {
    idempotencyKey: `profit-key-${Date.now()}-${++n}`,
    lines: lines.map((l, i) => ({ key: `k${i}`, productId: l.productId, variantId: l.variantId ?? null, qty: l.qty ?? 1, bundle: [], personalization: null })),
    fulfillment: 'delivery' as const,
    customer: { name: 'سارة أحمد', phoneCode: '967', phone: `77100000${n}`, country: 'اليمن', city: 'صنعاء' },
    expectedTotal: 0,
  }
  input.expectedTotal = (await m.orders.quoteForOrder(input, null, null)).total
  return (await m.orders.getOrder((await m.orders.createOrder(input, { ipHash: 'x', accountId: null })).id))!
}
const pay = (id: number) => m.orders.updatePaymentStatus(id, 'paid', actor)
const stats = async () => m.profit.profitStats(await m.stats.resolveRange({}))
const reset = () => m.db.db().prepare("UPDATE orders SET status='cancelled'").run()
const costs = async (id: number) => (await m.orders.getOrderItems(id)).map((i) => (i as unknown as { unit_cost: number | null }).unit_cost)

test('سعر الشراء يُحفظ ويُثبت مع الطلب: خيار، ومجموعة من مكوناتها، وهدية', async () => {
  const p = (await m.products.productToInput(ids.sized))!
  assert.deepEqual([p.cost, p.variants!.map((v) => v.cost)], [4000, [null, 7000]])
  assert.equal((await m.products.productToInput(ids.set))!.cost, null)
  await m.settings.setSetting('spendGift', { enabled: true, threshold: 20000, productId: ids.gift, name: '' })
  const v50 = p.variants![0].id!
  const o = await order({ productId: ids.oud }, { productId: ids.sized, variantId: v50 }, { productId: ids.sized, variantId: v100 }, { productId: ids.set })
  assert.deepEqual(await costs(o.id), [6177, 4000, 7000, 6177 * 2 + 7000, 300])
  await m.settings.setSetting('spendGift', { enabled: false, threshold: 0, productId: null, name: '' })
  await reset()
})

test('الربح: بلا التوصيل، والمدفوع وحده، والمتوقع لغيره، ولا يتغير بتغيّر سعر الشراء', async () => {
  const a = await order({ productId: ids.oud, qty: 2 })
  const b = await order({ productId: ids.sized, variantId: v100 })
  assert.equal(a.total, 20000 + 1500)
  let s = await stats()
  assert.deepEqual([s.paid.orders, s.expected.orders, s.expected.profit], [0, 2, 2 * (10000 - 6177) + 8000])
  await pay(a.id)
  s = await stats()
  assert.deepEqual(s.paid, { orders: 1, sales: 20000, cost: 12354, profit: 7646 })
  assert.equal(s.expected.profit, 8000)
  await m.products.saveProduct({ ...(await m.products.productToInput(ids.oud))!, cost: 9000 }, actor)
  assert.equal((await stats()).paid.profit, 7646)
  // مرتجع أُعيد للمخزون واسترد العميل ثمنه: يبقى ربح القطعة الثانية
  const [item] = await m.orders.getOrderItems(a.id)
  await m.orders.recordReturn(a.id, [{ orderItemId: item.id, qty: 1 }], true, '', actor)
  await m.db.db().prepare('INSERT INTO refunds(order_id,amount) VALUES(?,10000)').run(a.id)
  assert.equal((await stats()).paid.profit, 10000 - 6177)
  await m.orders.cancelOrder(b.id, actor, '')
  assert.equal((await stats()).expected.orders, 0)
  await reset()
})

test('منتج بلا سعر شراء: طلبه لا يُحسب ويُسمّى، ثم يُحسب متى كُتب سعره', async () => {
  const o = await order({ productId: ids.plain }, { productId: ids.oud })
  await pay(o.id)
  let s = await stats()
  assert.deepEqual([s.paid.orders, s.uncounted, s.missing], [0, 1, [{ id: ids.plain, name: 'كريم' }]])
  await m.products.saveProduct({ ...(await m.products.productToInput(ids.plain))!, cost: 2000 }, actor)
  s = await stats()
  assert.deepEqual([s.uncounted, s.paid.profit], [0, 15000 - 2000 - 9000])
})

test('سعر الشراء لا يصل للعميل', async () => {
  await m.products.saveProduct({ ...(await m.products.productToInput(ids.oud))!, cost: 6177 }, actor)
  const o = await order({ productId: ids.oud }, { productId: ids.set })
  const slug = (await m.products.productToInput(ids.oud))!.slug!
  const input = { lines: [{ key: 'k', productId: ids.oud, variantId: null, qty: 1, bundle: [], personalization: null }] }
  const seen = JSON.stringify([
    await m.view.publicItems(o),
    await m.view.publicEvents(o.id),
    await m.catalog.getProductDetailBySlug(slug),
    (await import('../lib/server/pricing')).publicQuote(await m.orders.quoteForOrder(input as never, null, null)),
    await m.orders.buildOrderWhatsappMessage(o, await m.orders.getOrderItems(o.id)),
  ])
  assert.ok(seen.includes('عطر عود'))
  assert.ok(!/cost|6177|61\.77/.test(seen))
})

test('ملف المنتجات: عمود سعر الشراء يُصدَّر ويُستورد، وملف قديم بلا العمود لا يمسحه', async () => {
  const text = await m.csv.productsCsv()
  assert.match(text, /,cost\r?\n/)
  const sku = (await m.products.productToInput(ids.oud))!.sku!
  await m.csv.commitImport(`type,sku,name,price\nsimple,${sku},عطر عود,110`, actor)
  assert.equal((await m.products.productToInput(ids.oud))!.cost, 6177)
  await m.csv.commitImport(`type,sku,name,price,cost\nsimple,${sku},عطر عود,110,70.5`, actor)
  assert.equal((await m.products.productToInput(ids.oud))!.cost, 7050)
})

test('ملف PDF: المخزون بقيمة الشراء والبيع والإجمالي، وباقي الأقسام', async () => {
  const { pdfTable, PDF_KINDS } = await import('../lib/server/admin/pdf-data')
  const { stockRows, stockTotals } = await import('../lib/server/admin/stock')
  const rows = await stockRows({})
  const t = stockTotals(rows)
  assert.ok(rows.length > 0)
  assert.equal(t.cost, rows.reduce((a, r) => a + (r.cost == null ? 0 : Math.max(0, r.stock) * r.cost), 0))
  assert.equal(t.value, rows.reduce((a, r) => a + Math.max(0, r.stock) * r.price, 0))
  assert.equal(t.profit, rows.reduce((a, r) => a + (r.cost == null ? 0 : Math.max(0, r.stock) * (r.price - r.cost)), 0))
  // التصفية بالقسم تتبع الأقسام: قسم جديد، ونقل منتج إليه، وتغيير اسمه، وحذفه
  const { stockCategories } = await import('../lib/server/admin/stock')
  const { db } = await import('../lib/server/db')
  const { id } = (await db().prepare("INSERT INTO categories(name,slug,sort) VALUES('قسم مؤقت','tmp-inv',99) RETURNING id").get<{ id: number }>())!
  const chip = async () => (await stockCategories(await stockRows({}))).find((c) => c.value === String(id))
  assert.equal((await chip())!.count, 0)
  const old = rows[0]
  await db().prepare('UPDATE products SET category_id=? WHERE id=?').run(id, old.product_id)
  await db().prepare("UPDATE categories SET name='عطور الشتاء' WHERE id=?").run(id)
  assert.deepEqual(await chip(), { value: String(id), label: 'عطور الشتاء', count: 1 })
  const only = await stockRows({ category: String(id) })
  assert.ok(only.length > 0 && only.every((r) => r.product_id === old.product_id && r.category === 'عطور الشتاء'))
  assert.match((await pdfTable('inventory', { category: String(id) })).title, /عطور الشتاء/)
  await db().prepare('DELETE FROM categories WHERE id=?').run(id)
  assert.equal(await chip(), undefined)
  assert.ok((await stockRows({ category: 'none' })).some((r) => r.product_id === old.product_id))
  await db().prepare('UPDATE products SET category_id=? WHERE id=?').run(old.category_id, old.product_id)
  for (const k of PDF_KINDS) {
    const p = await pdfTable(k, {}).catch((e: Error) => (/لا يوجد شيء/.test(e.message) ? null : Promise.reject(e)))
    if (p) for (const r of [...p.rows, p.total]) assert.equal(r.length, p.cols.length)
  }
})
