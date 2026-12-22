// اختبارات: التنبيه بالتوفر، هدية المشتريات، السلة المتروكة، نقاط الولاء
import { test, before } from 'node:test'
import assert from 'node:assert/strict'

process.env.PGLITE_DIR = 'memory://'

type M = {
  db: typeof import('../lib/server/db')
  products: typeof import('../lib/server/products')
  orders: typeof import('../lib/server/orders')
  settings: typeof import('../lib/server/settings')
  followup: typeof import('../lib/server/followup')
  loyalty: typeof import('../lib/server/loyalty')
  accounts: typeof import('../lib/server/customer-auth')
  deletion: typeof import('../lib/server/deletion')
  backup: typeof import('../lib/server/backup')
  shayyek: typeof import('../lib/server/shayyek')
}
let m: M
const actor = { id: 1, name: 'مختبر' }
let perfume = 0
let sample = 0
let scarce = 0
let accountId = 0
let n = 0

before(async () => {
  m = {
    db: await import('../lib/server/db'),
    products: await import('../lib/server/products'),
    orders: await import('../lib/server/orders'),
    settings: await import('../lib/server/settings'),
    followup: await import('../lib/server/followup'),
    loyalty: await import('../lib/server/loyalty'),
    accounts: await import('../lib/server/customer-auth'),
    deletion: await import('../lib/server/deletion'),
    backup: await import('../lib/server/backup'),
    shayyek: await import('../lib/server/shayyek'),
  }
  await (await import('../lib/server/appearance')).ensureAppearance()
  perfume = await m.products.saveProduct({ type: 'simple', name: 'عطر ورد', status: 'published', price: 20000, trackStock: false, manualAvailability: 'in_stock' }, actor)
  sample = await m.products.saveProduct({ type: 'simple', name: 'عينة عطر', status: 'draft', price: 1000, trackStock: true, stock: 2 }, actor)
  scarce = await m.products.saveProduct({ type: 'simple', name: 'عطر نادر', status: 'published', price: 9000, trackStock: true, stock: 0 }, actor)
  await m.db.db().prepare("INSERT INTO shipping_zones(name,country,cities,fee,free_shipping_eligible) VALUES('صنعاء','اليمن','[\"صنعاء\"]',?,1)").run(1500)
  const reg = await m.accounts.registerAccount({ phoneCode: '967', phone: '771000001', password: 'ward-7788', email: 'sara@gmail.com', name: 'سارة أحمد' }, 'ip')
  assert.ok(reg.step === 'done')
  accountId = reg.account.id
})

const line = (productId: number, qty = 1) => ({ key: `${productId}:0::`, productId, variantId: null, qty, bundle: [], personalization: null })
const customer = (phone: string) => ({ name: 'سارة أحمد', phoneCode: '967', phone, country: 'اليمن', city: 'صنعاء' })
async function order(qty: number, opts: { account?: number | null; usePoints?: boolean; phone?: string } = {}) {
  const input = {
    idempotencyKey: `growth-key-${Date.now()}-${++n}`,
    lines: [line(perfume, qty)],
    fulfillment: 'delivery' as const,
    customer: customer(opts.phone || '771000001'),
    usePoints: opts.usePoints,
    expectedTotal: 0,
  }
  input.expectedTotal = (await m.orders.quoteForOrder(input, null, opts.account)).total
  const r = await m.orders.createOrder(input, { ipHash: 'x', accountId: opts.account ?? null })
  return (await m.orders.getOrder(r.id))!
}
const finish = async (id: number) => {
  await m.orders.updatePaymentStatus(id, 'paid', actor)
  await m.orders.updateOrderStatus(id, 'confirmed', actor)
  await m.orders.updateOrderStatus(id, 'completed', actor)
}
const stock = async (id: number) => (await m.db.db().prepare('SELECT stock FROM products WHERE id=?').get<{ stock: number }>(id))!.stock
const notices = async (title: string) => (await m.db.db().prepare('SELECT COUNT(*) n FROM notifications WHERE title=?').get<{ n: number }>(title))!.n
const age = (table: string, col: string, minutes: number) => m.db.db().prepare(`UPDATE ${table} SET ${col}=?`).run(m.db.nowSql(new Date(Date.now() - minutes * 60000)))

test('أعلمني إذا توفّر: يُسجل مرة واحدة، وينبَّه المالك مرة عند التوفر', async () => {
  const add = (phone: string) => m.followup.addStockAlert({ productId: scarce, variantId: null, phoneCode: '967', phone })
  await assert.rejects(m.followup.addStockAlert({ productId: perfume, variantId: null, phoneCode: '967', phone: '771000002' }), /متوفر الآن/)
  await assert.rejects(add('12'), /رقم/)
  assert.equal((await add('771000002')).existing, false)
  assert.equal((await add('0771000002')).existing, true)
  await add('771000003')
  await m.followup.sweepFollowup()
  assert.equal(await notices('توفّر منتج ينتظره عملاء'), 0)
  assert.equal(await m.followup.followupCount(), 0)

  await m.db.db().prepare('UPDATE products SET stock=5 WHERE id=?').run(scarce)
  await m.followup.sweepFollowup()
  await m.followup.sweepFollowup()
  assert.equal(await notices('توفّر منتج ينتظره عملاء'), 1)
  assert.equal(await m.followup.followupCount(), 2)
  const [a] = await m.followup.listAlerts()
  assert.ok(a.available > 0)
  const text = decodeURIComponent(a.wa)
  assert.match(text, /عطر نادر/)
  assert.match(text, /\/product\//)
  assert.doesNotMatch(text, /\{\w+\}/)
  await m.followup.markContacted('alerts', a.id)
  assert.equal(await m.followup.followupCount(), 1)
  await age('stock_alerts', 'contacted_at', 31 * 1440)
  await m.followup.sweepFollowup()
  assert.equal((await m.followup.listAlerts()).length, 0)
})

test('هدية المشتريات: تُضاف عند المبلغ بعد الخصم، وتُخصم من المخزون، وتعود بالإلغاء، وتتوقف إن نفدت', async () => {
  await m.settings.setSetting('spendGift', { enabled: true, threshold: 30000, productId: sample, name: '' })
  const q1 = await m.orders.quoteForOrder({ idempotencyKey: '', lines: [line(perfume, 1)], fulfillment: 'delivery', customer: customer('771000001'), expectedTotal: 0 })
  assert.deepEqual([q1.spendGift?.earned, q1.spendGift?.remaining, q1.giftItem], [false, 10000, null])
  const o = await order(2)
  const items = await m.orders.getOrderItems(o.id)
  assert.equal(o.subtotal, 40000)
  assert.deepEqual(items.map((i) => [i.product_type, i.line_total]), [['simple', 40000], ['gift', 0]])
  assert.equal(await stock(sample), 1)
  assert.match(await m.orders.buildOrderWhatsappMessage(o, items), /هدية: عينة عطر[\s\S]*مجاناً/)
  await m.orders.cancelOrder(o.id, actor, '')
  assert.equal(await stock(sample), 2)
  await order(2, { phone: '771000011' })
  await order(2, { phone: '771000012' })
  assert.equal(await stock(sample), 0)
  const none = await order(2, { phone: '771000013' })
  assert.equal((await m.orders.getOrderItems(none.id)).length, 1)
  await m.settings.setSetting('spendGift', { enabled: true, threshold: 30000, productId: null, name: 'بطاقة إهداء' })
  assert.equal((await m.orders.getOrderItems((await order(2, { phone: '771000014' })).id))[1].name, 'هدية: بطاقة إهداء')
  await m.settings.setSetting('spendGift', { enabled: false, threshold: 30000, productId: null, name: '' })
})

test('السلة المتروكة: لا تظهر قبل المهلة، ورابطها يعيد المنتجات بلا بيانات شخصية، وتُغلق بالطلب', async () => {
  const save = (ref: string, phone = '771000021') => m.followup.saveCart({ ref, phoneCode: '967', phone, name: 'منى علي', lines: [line(perfume, 2)], coupon: null })
  await save('a'.repeat(32))
  await save('b'.repeat(32))
  assert.equal((await m.followup.listCarts()).length, 0)
  await age('abandoned_carts', 'updated_at', 61)
  await m.followup.sweepFollowup()
  await m.followup.sweepFollowup()
  assert.equal(await notices('سلة لم تكتمل'), 1)
  const [c, ...rest] = await m.followup.listCarts()
  assert.equal(rest.length, 0)
  const text = decodeURIComponent(c.wa)
  assert.match(text, /مرحباً منى/)
  assert.match(text, /عطر ورد × 2/)
  const token = text.match(/restore=([\w-]+)/)![1]
  await m.db.db().prepare('UPDATE products SET price=21000 WHERE id=?').run(perfume)
  const back = (await m.followup.restoreCart(token))!
  await m.db.db().prepare('UPDATE products SET price=20000 WHERE id=?').run(perfume)
  assert.deepEqual([back.lines[0].qty, back.lines[0].unitPrice], [2, 21000])
  assert.doesNotMatch(JSON.stringify(back), /771000021|منى/)

  await m.followup.markContacted('carts', c.id)
  const o = await order(1, { phone: '771000021' })
  assert.equal((await m.followup.listCarts())[0].orderId, o.id)
  assert.equal(await m.followup.restoreCart(token), null)

  // من رُوسل ثم عاد قريباً لا يتكرر تنبيهه، وإن عاد بعد مدة ظهر من جديد
  const contacted = async () => (await m.db.db().prepare("SELECT contacted_at c FROM abandoned_carts WHERE phone LIKE '%771000022'").get<{ c: string | null }>())!.c
  await save('c'.repeat(32), '771000022')
  await m.db.db().prepare("UPDATE abandoned_carts SET contacted_at=?, notified=1 WHERE phone LIKE '%771000022'").run(new Date().toISOString().slice(0, 19).replace('T', ' '))
  await save('c'.repeat(32), '771000022')
  assert.ok(await contacted())
  await m.db.db().prepare("UPDATE abandoned_carts SET contacted_at='2020-01-01 00:00:00' WHERE phone LIKE '%771000022'").run()
  await save('c'.repeat(32), '771000022')
  assert.equal(await contacted(), null)
  await order(1, { phone: '771000022' })
  await save('d'.repeat(32), '771000023')
  await order(1, { phone: '771000023' })
  assert.equal((await m.db.db().prepare('SELECT COUNT(*) n FROM abandoned_carts WHERE order_id IS NULL').get<{ n: number }>())!.n, 0)
})

test('نقاط الولاء: تُكسب بعد الاكتمال والدفع، وتُستبدل، وتعود بالإلغاء، وتُسحب بالمرتجع', async () => {
  const bal = () => m.loyalty.pointsBalance(accountId)
  await m.settings.setSetting('loyalty', { enabled: true, earnRate: 1, redeemPoints: 100, redeemValue: 500, maxPercent: 50 })
  const guest = await order(1, { phone: '771000031' })
  await finish(guest.id)
  assert.equal(await bal(), 0)

  const o1 = await order(2, { account: accountId })
  await m.orders.updateOrderStatus(o1.id, 'completed', actor)
  assert.equal(await bal(), 0)
  // تغيير النسبة لاحقاً لا يغيّر ما وُعد به العميل
  await m.settings.setSetting('loyalty', { enabled: true, earnRate: 3, redeemPoints: 100, redeemValue: 500, maxPercent: 50 })
  await m.orders.updatePaymentStatus(o1.id, 'paid', actor)
  await m.loyalty.syncOrderPoints(o1.id)
  assert.equal(await bal(), 400)
  await m.settings.setSetting('loyalty', { enabled: true, earnRate: 1, redeemPoints: 100, redeemValue: 500, maxPercent: 50 })

  const o2 = await order(1, { account: accountId, usePoints: true })
  assert.deepEqual([o2.points_used, o2.points_discount, o2.total], [400, 2000, 20000 - 2000 + 1500])
  assert.equal(await bal(), 0)
  assert.match(await m.orders.buildOrderWhatsappMessage(o2, await m.orders.getOrderItems(o2.id)), /خصم النقاط/)
  await m.orders.cancelOrder(o2.id, actor, '')
  await m.loyalty.syncOrderPoints(o2.id)
  assert.equal(await bal(), 400)

  // حذف طلب لم يُسلَّم يعيد نقاطه
  const o3 = await order(1, { account: accountId, usePoints: true })
  await m.deletion.deleteOrders([o3.id], actor)
  assert.equal(await bal(), 400)

  const [item] = await m.orders.getOrderItems(o1.id)
  await m.orders.recordReturn(o1.id, [{ orderItemId: item.id, qty: 1 }], false, '', actor)
  assert.equal(await bal(), 200)
  await m.orders.updatePaymentStatus(o1.id, 'refunded', actor)
  assert.equal(await bal(), 0)

  assert.equal(await m.loyalty.adjustPoints(accountId, 150, 'تعويض', actor), 150)
  await assert.rejects(m.loyalty.adjustPoints(accountId, -200, '', actor), /150/)
})

test('السقف ومضاعفات الاستبدال، والنقاط لا تعمل بلا حساب مسجل', async () => {
  const s = { enabled: true, earnRate: 1, redeemPoints: 100, redeemValue: 500, maxPercent: 50 }
  assert.deepEqual(m.loyalty.redeemable(99, 100000, s), { points: 0, discount: 0 })
  assert.deepEqual(m.loyalty.redeemable(1050, 100000, s), { points: 1000, discount: 5000 })
  assert.deepEqual(m.loyalty.redeemable(5000, 8000, s), { points: 800, discount: 4000 })
  assert.deepEqual(m.loyalty.redeemable(-50, 8000, s), { points: 0, discount: 0 })
  const o = await order(1, { usePoints: true, phone: '771000041' })
  assert.deepEqual([o.points_used, o.total], [0, 21500])
})

test('طلبان متزامنان لا يستبدلان النقاط نفسها', async () => {
  await m.loyalty.adjustPoints(accountId, 50, '', actor)
  const r = await Promise.allSettled([order(1, { account: accountId, usePoints: true }), order(1, { account: accountId, usePoints: true })])
  assert.ok(r.some((x) => x.status === 'fulfilled'))
  assert.equal(await m.loyalty.pointsBalance(accountId), 0)
})

test('لا تصل أرقام العملاء الجديدة إلى شيّك، وتبقى الجداول في النسخة الاحتياطية، ويمحوها حذف العميل', async () => {
  await m.shayyek.saveKey('x'.repeat(40))
  await m.db.db().prepare('UPDATE products SET stock=0 WHERE id=?').run(scarce)
  await m.followup.addStockAlert({ productId: scarce, variantId: null, phoneCode: '967', phone: '771000001' })
  await m.followup.saveCart({ ref: 'e'.repeat(32), phoneCode: '967', phone: '771000001', name: 'سارة أحمد', lines: [line(perfume)], coupon: null })
  await order(1, { account: accountId, phone: '771000051' })
  const sent = await m.db.db().prepare('SELECT payload FROM webhook_deliveries').all<{ payload: string }>()
  assert.ok(sent.length)
  assert.doesNotMatch(JSON.stringify(sent), /7710000|سارة|phone/)

  const file = await m.backup.exportData()
  const count = async () => (await m.db.db().prepare('SELECT (SELECT COUNT(*) FROM stock_alerts)+(SELECT COUNT(*) FROM abandoned_carts)+(SELECT COUNT(*) FROM loyalty_points) n').get<{ n: number }>())!.n
  const was = await count()
  await m.db.db().prepare('DELETE FROM loyalty_points').run()
  await m.backup.restoreBackup(file)
  assert.equal(await count(), was)

  const c = (await m.db.db().prepare('SELECT id FROM customers WHERE phone=?').get<{ id: number }>('967771000001'))!
  await m.deletion.deleteCustomers([c.id], false, actor)
  for (const t of ['stock_alerts', 'abandoned_carts']) {
    assert.equal((await m.db.db().prepare(`SELECT COUNT(*) n FROM ${t} WHERE phone='967771000001'`).get<{ n: number }>())!.n, 0)
  }
  assert.equal(await m.loyalty.pointsBalance(accountId), 0)
})
