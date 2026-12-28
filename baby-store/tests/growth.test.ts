// اختبارات: التنبيه بالتوفر، هدية المشتريات، السلة المتروكة، رصيد العميل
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
  // منتج مختار: يظهر اسمه في السلة. بلا منتج ولا اسم: هدية مفاجأة
  assert.equal(q1.spendGift?.name, 'عينة عطر')
  await m.settings.setSetting('spendGift', { enabled: true, threshold: 30000, productId: null, name: '' })
  const q2 = await m.orders.quoteForOrder({ idempotencyKey: '', lines: [line(perfume, 1)], fulfillment: 'delivery', customer: customer('771000001'), expectedTotal: 0 })
  assert.deepEqual([q2.spendGift?.name, q2.spendGift?.image], [null, null])
  assert.equal((await m.orders.getOrderItems((await order(2, { phone: '771000015' })).id))[1].name, 'هدية مفاجأة')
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

test('رصيد العميل: يُكسب بعد الاكتمال والدفع، ويُستخدم، ويعود بالإلغاء، ويُسحب بالمرتجع', async () => {
  const bal = () => m.loyalty.pointsBalance(accountId)
  await m.settings.setSetting('loyalty', { enabled: true, percent: 5 })
  const guest = await order(1, { phone: '771000031' })
  await finish(guest.id)
  assert.equal(await bal(), 0)

  const o1 = await order(2, { account: accountId })
  await m.orders.updateOrderStatus(o1.id, 'completed', actor)
  assert.equal(await bal(), 0)
  // تغيير النسبة لاحقاً لا يغيّر ما وُعد به العميل
  await m.settings.setSetting('loyalty', { enabled: true, percent: 15 })
  await m.orders.updatePaymentStatus(o1.id, 'paid', actor)
  await m.loyalty.syncOrderPoints(o1.id)
  assert.equal(await bal(), 2000)
  await m.settings.setSetting('loyalty', { enabled: true, percent: 5 })

  const o2 = await order(1, { account: accountId, usePoints: true })
  assert.deepEqual([o2.points_used, o2.points_discount, o2.total], [2000, 2000, 20000 - 2000 + 1500])
  assert.equal(await bal(), 0)
  assert.match(await m.orders.buildOrderWhatsappMessage(o2, await m.orders.getOrderItems(o2.id)), /من رصيد العميل/)
  // «الهدايا والرصيد»: المستخدم والقادم والهدايا، وزائر بلا حساب لا رصيد له
  await m.db.db().prepare("INSERT INTO order_items(order_id,product_type,name,sku,options,unit_price,qty,line_total,personalization_fee,components) VALUES(?,'gift','هدية: عينة','GIFT','[]',0,1,0,0,'[]')").run(o2.id)
  const perks = await m.loyalty.customerPerks((await m.db.db().prepare('SELECT phone FROM customer_accounts WHERE id=?').get<{ phone: string }>(accountId))!.phone)
  assert.deepEqual(perks.points, { accountId, store: [], balance: 0, used: 2000, pending: 900 })
  assert.deepEqual((await m.loyalty.customerPerks(o2.customer_phone)).points, perks.points)
  const [gift] = (await m.loyalty.customerPerks(o2.customer_phone)).gifts
  assert.deepEqual([gift.number, gift.name, gift.taken, gift.taken_at], [o2.number, 'عينة', false, null])
  // أخذها: يوم اكتمال الطلب، ثم نعيد الطلب كما كان
  await m.db.db().prepare("UPDATE orders SET status='completed', completed_at='2026-01-05 10:00:00' WHERE id=?").run(o2.id)
  const [took] = (await m.loyalty.customerPerks(o2.customer_phone)).gifts
  assert.deepEqual([took.taken, took.taken_at], [true, '2026-01-05 10:00:00'])
  await m.db.db().prepare('UPDATE orders SET status=?, completed_at=NULL WHERE id=?').run(o2.status, o2.id)
  assert.equal((await m.loyalty.customerPerks(guest.customer_phone)).points, null)
  const { listCustomers: findCustomers } = await import('../lib/server/admin/queries')
  assert.deepEqual((await findCustomers(guest.number)).rows.map((r) => r.phone), [guest.customer_phone])
  // مع الكتابة: كل رقم يضيّق النتيجة، ومفتاح الدولة لا يُطابق الجميع
  const { listOrders: findOrders } = await import('../lib/server/admin/queries')
  const typed = '771000031'
  let last = Infinity
  for (let i = 1; i <= typed.length; i++) {
    const { rows } = await findOrders({ q: typed.slice(0, i) })
    assert.ok(rows.some((r) => r.id === guest.id) && rows.length <= last)
    assert.ok((await findCustomers(typed.slice(0, i))).rows.some((r) => r.phone === guest.customer_phone))
    last = rows.length
  }
  assert.equal(last, 1)
  assert.equal((await findOrders({ q: '96' })).rows.length, 0)
  assert.ok((await findOrders({ q: guest.number.slice(0, 3) })).rows.some((r) => r.id === guest.id))
  await m.orders.cancelOrder(o2.id, actor, '')
  await m.loyalty.syncOrderPoints(o2.id)
  assert.equal(await bal(), 2000)

  // حذف طلب لم يُسلَّم يعيد رصيده
  const o3 = await order(1, { account: accountId, usePoints: true })
  await m.deletion.deleteOrders([o3.id], actor)
  assert.equal(await bal(), 2000)

  const [item] = await m.orders.getOrderItems(o1.id)
  await m.orders.recordReturn(o1.id, [{ orderItemId: item.id, qty: 1 }], false, '', actor)
  assert.equal(await bal(), 1000)
  await m.orders.updatePaymentStatus(o1.id, 'refunded', actor)
  assert.equal(await bal(), 0)

  assert.equal(await m.loyalty.adjustPoints(accountId, 150, 'تعويض', actor), 150)
  await assert.rejects(m.loyalty.adjustPoints(accountId, -200, '', actor), /1\.5/)
})

test('الخصم من الرصيد لا يتجاوز الرصيد ولا قيمة المنتجات، ولا يعمل بلا حساب مسجل', async () => {
  assert.equal(m.loyalty.redeemable(1550, 8000), 1550)
  assert.equal(m.loyalty.redeemable(9000, 8000), 8000)
  assert.equal(m.loyalty.redeemable(-50, 8000), 0)
  const o = await order(1, { usePoints: true, phone: '771000041' })
  assert.deepEqual([o.points_used, o.total], [0, 21500])
})

test('طلبان متزامنان لا يستخدمان الرصيد نفسه', async () => {
  await m.loyalty.adjustPoints(accountId, 850, '', actor)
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

test('عميل مميز: مجموع المشتريات دون الملغي والمسترد، والتنبيه مرة واحدة عند بلوغ الحد', async () => {
  const c = await import('../lib/server/customers')
  const { listCustomers } = await import('../lib/server/admin/queries')
  const d = m.db.db()
  const phone = '967779990001'
  const id = Number((await d.prepare("INSERT INTO customers(phone,name) VALUES(?,'مميزة')").run(phone)).lastInsertRowid)
  const mk = async (total: number, status: string) =>
    Number((await d.prepare("INSERT INTO orders(number,token,idempotency_key,customer_id,customer_name,customer_phone,fulfillment,subtotal,total,currency,currency_symbol,status) VALUES(?,?,?,?,'مميزة',?,'delivery',?,?,'SAR','ر.س',?)").run(`V${total}${status}`, `tok-vip-${total}-${status}-xxxxxxxxxxxx`, `k-vip-${total}-${status}`, id, phone, total, total, status)).lastInsertRowid)
  const a = await mk(60000, 'completed')
  await mk(50000, 'pending')
  await mk(90000, 'cancelled')
  await d.prepare('INSERT INTO payments(order_id,amount) VALUES(?,60000)').run(a)
  await d.prepare('INSERT INTO refunds(order_id,amount) VALUES(?,10000)').run(a)
  assert.deepEqual(await c.customerSpending(id), { spent: 100000, paid: 50000, remaining: 50000, orders: 2 })
  assert.equal(await c.vipThreshold(), null)
  await m.settings.setSetting('vip', { enabled: true, threshold: 100000 })
  assert.equal(await c.vipThreshold(), 100000)
  assert.deepEqual((await listCustomers('مميزة', 1, { vip: 100000 })).rows.map((r) => r.orders_total), [100000])
  assert.equal((await listCustomers('مميزة', 1, { vip: 100001 })).total, 0)
  // طلبان عبر المتجر: الأول دون الحد والثاني يتجاوزه، والثالث لا يكرر التنبيه
  await m.settings.setSetting('vip', { enabled: true, threshold: 50000 })
  const notes = async () => (await d.prepare("SELECT COUNT(*) n FROM notifications WHERE type='vip'").get<{ n: number }>())!.n
  const seen: number[] = []
  for (let i = 0; i < 3; i++) {
    await order(2, { phone: '779990002' })
    seen.push(await notes())
  }
  assert.deepEqual(seen, [0, 1, 1])
  await m.settings.setSetting('vip', { enabled: false, threshold: 0 })
})

test('زر «استلمت التحويل»: مقفل حتى يُسجل التحويل كاملاً، ثم يؤكد الطلب والدفع', async () => {
  const paid = async (id: number) => (await m.db.db().prepare('SELECT amount FROM payments WHERE order_id=? ORDER BY id').all<{ amount: number }>(id)).map((x) => x.amount)
  const add = (id: number, amount: number) => m.db.db().prepare('INSERT INTO payments(order_id,amount) VALUES(?,?)').run(id, amount)
  const locked = (x: { code?: string }) => x.code === 'NO_PAYMENT'
  const a = await order(1, { phone: '771000071' })
  await assert.rejects(m.orders.confirmTransfer(a.id, actor, { confirmOrder: true }), locked)
  assert.equal((await m.orders.getOrder(a.id))!.status, 'pending')
  await add(a.id, a.total)
  await m.orders.confirmTransfer(a.id, actor, { confirmOrder: true })
  const again = await m.orders.confirmTransfer(a.id, actor, { confirmOrder: true })
  assert.deepEqual([again.status, again.payment_status, await paid(a.id)], ['confirmed', 'paid', [a.total]])

  // تحويل جزئي: يبقى مقفلاً حتى يكتمل، ومن لا يملك صلاحية الطلبات لا يغيّر حالة الطلب
  const b = await order(1, { phone: '771000072' })
  await add(b.id, 5000)
  await assert.rejects(m.orders.confirmTransfer(b.id, actor, { confirmOrder: false }), locked)
  await add(b.id, b.total - 5000)
  const rb = await m.orders.confirmTransfer(b.id, actor, { confirmOrder: false })
  assert.deepEqual([rb.status, rb.payment_status, await paid(b.id)], ['pending', 'paid', [5000, b.total - 5000]])

  // طلب متقدم لا يرجع للوراء
  const c = await order(1, { phone: '771000073' })
  await m.orders.updateOrderStatus(c.id, 'shipped', actor)
  await add(c.id, c.total)
  assert.equal((await m.orders.confirmTransfer(c.id, actor, { confirmOrder: true })).status, 'shipped')

  // حجز منتهٍ أو طلب ملغي: يُرفض ولا يتغير الدفع
  const e = await order(1, { phone: '771000074' })
  await m.db.db().prepare("UPDATE orders SET stock_state='released' WHERE id=?").run(e.id)
  await add(e.id, e.total)
  await assert.rejects(m.orders.confirmTransfer(e.id, actor, { confirmOrder: true }), (x: { code?: string }) => x.code === 'STOCK_RELEASED')
  const f = await order(1, { phone: '771000075' })
  await m.orders.cancelOrder(f.id, actor, '')
  await assert.rejects(m.orders.confirmTransfer(f.id, actor, { confirmOrder: true }))
  assert.equal((await m.orders.getOrder(e.id))!.payment_status, 'awaiting_transfer')
})

test('رقم لا يطابق الدولة المختارة: يُقترح تصحيح الدولة، ولا يُلمس الرقم الصحيح', async () => {
  const { phoneMismatch, dialCodeOf, validatePhone } = await import('../lib/shared/phone')
  assert.deepEqual(phoneMismatch('967', '0559559551'), ['966', '971'])
  assert.deepEqual(phoneMismatch('967', '٥٥٩٥٥٩٥٥١'), ['966', '971'])
  assert.deepEqual(phoneMismatch('966', '771234567'), ['967'])
  assert.deepEqual([phoneMismatch('967', '771234567'), phoneMismatch('966', '0559559551'), phoneMismatch('967', '055')], [[], [], []])
  assert.deepEqual([dialCodeOf('+966559559551'), dialCodeOf('00967771234567'), dialCodeOf('0559559551')], ['966', '967', ''])
  assert.equal(validatePhone('967', '0559559551').ok, false)
  assert.deepEqual(validatePhone('966', '0559559551'), { ok: true, intl: '966559559551' })
})

test('نافذة التسجيل: من يسجل منها يحصل على المبلغ مرة واحدة ويستخدمه في طلبه، وغيره لا', async () => {
  await m.settings.setSetting('welcome', { enabled: true, amount: 1000 })
  await m.settings.setSetting('loyalty', { enabled: false, percent: 5 })
  const reg = (phone: string, email: string, source?: 'popup') => m.accounts.registerAccount({ phoneCode: '967', phone, password: 'ward-7788', email, name: 'ليلى سعيد', source }, `w${phone}`)
  const a = await reg('771000091', 'laila@gmail.com', 'popup')
  const b = await reg('771000092', 'other91@gmail.com')
  assert.ok(a.step === 'done' && b.step === 'done')
  assert.equal(await m.loyalty.pointsBalance(a.account.id), 1000)
  assert.equal(await m.loyalty.pointsBalance(b.account.id), 0)
  await assert.rejects(reg('771000091', 'laila2@gmail.com', 'popup'), (e: { code?: string }) => e.code === 'EXISTS')
  const o = await order(1, { account: a.account.id, usePoints: true, phone: '771000091' })
  assert.equal(o.points_discount, 1000)
  assert.equal(o.points_rate, 0)
  assert.equal(await m.loyalty.pointsBalance(a.account.id), 0)
  // اشترى من المحل بجزء من رصيده
  await m.loyalty.adjustPoints(a.account.id, 1000, '', actor)
  await assert.rejects(m.loyalty.spendInStore(a.account.id, 1001, '', actor), /فقط/)
  assert.equal(await m.loyalty.spendInStore(a.account.id, 400, 'عطر', actor), 600)
  const perks = (await m.loyalty.customerPerks('967771000091')).points!
  assert.deepEqual([perks.balance, perks.used, perks.store.length, perks.store[0].amount, perks.store[0].by], [600, 1400, 1, 400, actor.name])
  assert.ok(perks.store[0].at)
  assert.equal((await m.loyalty.topAccounts('771000091'))[0].id, a.account.id)
  const w = await m.loyalty.welcomeSignups()
  assert.deepEqual([w.total, w.given, w.ordered, w.rows[0].phone, w.rows[0].orders], [1, 1000, 1, '967771000091', 1])
  await m.settings.setSetting('welcome', { enabled: false, amount: 1000 })
  const c = await reg('771000093', 'late93@gmail.com', 'popup')
  assert.ok(c.step === 'done')
  assert.equal(await m.loyalty.pointsBalance(c.account.id), 0)
})

test('الكوبون: يُضاف، ويُرفض رقم الجوال مكان عدد المرات، والمستخدم في طلب لا يُحذف', async () => {
  const { SETTINGS_ROUTES } = await import('../lib/server/admin/settings-routes')
  const { NextRequest } = await import('next/server')
  const call = async (method: string, path: string, body?: object, params: Record<string, string> = {}) => {
    const r = SETTINGS_ROUTES.find((x) => x.method === method && x.path === path)!
    const req = new NextRequest('http://x/', { method, ...(body ? { body: JSON.stringify(body), headers: { 'content-type': 'application/json' } } : {}) })
    return (await r.handler({ req, params, user: { id: 1, name: 'x' } as never, ip: 'x', query: new URLSearchParams() })).json()
  }
  const base = { code: '200', description: 'هلا', type: 'percent', value: 1000, minOrder: null, maxDiscount: null, startsAt: null, endsAt: null, usageLimit: null, perCustomerLimit: 1, categoryIds: [], productIds: [], combineWithSale: true, active: true }
  const { id } = await call('POST', 'coupons', base)
  assert.ok(id > 0)
  await assert.rejects(call('POST', 'coupons', { ...base, code: 'P1X', perCustomerLimit: 773049942 }), /لرقم الجوال/)
  await assert.rejects(call('POST', 'coupons', { ...base, code: 'P2X', startsAt: '2026-12-28T00:00:00.000Z', endsAt: '2026-12-28T00:00:00.000Z' }), /بعد وقت بدايته/)
  const o = await order(1, { phone: '771000095' })
  await m.db.db().prepare('UPDATE orders SET coupon_id=? WHERE id=?').run(id, o.id)
  await assert.rejects(call('DELETE', 'coupons/:id', undefined, { id: String(id) }), /مستخدم/)
  assert.ok(await m.db.db().prepare('SELECT 1 FROM coupons WHERE id=?').get(id))
})
