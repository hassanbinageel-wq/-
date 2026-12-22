// اختبارات: جدول النوتات، نسّق مجموعتك، وقسمه في الرئيسية
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseNotes } from '../lib/shared/notes'
import { defaultPick, setTotal, shelfFor, type SetShelf } from '../lib/shared/set-builder'
import { defaultAppearance, normalizeAppearance } from '../lib/shared/theme'

test('النوتات: تُقسم إلى طبقات مرتبة مهما كان الفاصل', () => {
  const want = [{ tier: 'top', text: 'كمثرى وبرغموت' }, { tier: 'heart', text: 'ورد، ياسمين' }, { tier: 'base', text: 'مسك' }]
  assert.deepEqual(parseNotes('الافتتاحية: كمثرى وبرغموت — القلب: ورد، ياسمين — القاعدة: مسك')?.tiers, want)
  assert.deepEqual(parseNotes('نوتات القاعدة: مسك\nنوتات القلب: ورد، ياسمين\nنوتات الافتتاحية: كمثرى وبرغموت')?.tiers, want)
  assert.equal(parseNotes('كحول معطر. الافتتاحية: ليمون - القاعدة: عنبر')?.rest, 'كحول معطر')
})
test('النوتات: النص العادي يبقى كما هو', () => {
  for (const t of [null, '', 'زبدة الشيا، زيت الأرغان', 'القلب: ورد']) assert.equal(parseNotes(t), null)
})
test('نسّق مجموعتك: الرفوف والمجموع والاختيار الافتراضي', () => {
  assert.equal(shelfFor('men-perfumes', 'x')?.key, shelfFor('women-perfumes', 'y')?.key)
  assert.equal(shelfFor('gift-sets', 'x'), null)
  assert.deepEqual(shelfFor('candles', 'الشموع'), { key: 'candles', title: 'الشموع' })
  const c = (variantId: number, price: number) => ({ variantId, price, sku: '', label: '', optionsText: '' })
  const base = { slug: '', sku: '', name: '', image: null }
  const shelves: SetShelf[] = [
    { key: 'a', title: '', items: [{ ...base, id: 1, price: 100, choices: [c(11, 180), c(12, 100)] }] },
    { key: 'b', title: '', items: [{ ...base, id: 2, price: 50, choices: [] }] },
  ]
  assert.deepEqual(defaultPick(shelves[0].items[0]), { itemId: 1, variantId: 12 })
  assert.equal(setTotal(shelves, { a: { itemId: 1, variantId: 11 }, b: { itemId: 2, variantId: null } }), 230)
  assert.equal(setTotal(shelves, {}), 0)
})
test('الرئيسية: القسم يُضاف مرة واحدة ولا يعود بعد حذفه', () => {
  const old = defaultAppearance()
  delete old.home.v
  old.home.sections = old.home.sections.filter((s) => s.type !== 'set_builder')
  const up = normalizeAppearance(old)
  assert.equal(up.home.sections.filter((s) => s.type === 'set_builder').length, 1)
  assert.equal(up.home.sections.length, old.home.sections.length + 1)
  up.home.sections = up.home.sections.filter((s) => s.type !== 'set_builder')
  assert.equal(normalizeAppearance(up).home.sections.some((s) => s.type === 'set_builder'), false)
})
