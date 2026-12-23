// اختبارات: جدول النوتات، وأقسام الرئيسية
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseNotes } from '../lib/shared/notes'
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
test('الرئيسية: قسم «نسّق مجموعتك» المحذوف لا يظهر من مظهر محفوظ قديم', () => {
  const old = defaultAppearance()
  old.home.sections.splice(2, 0, { ...old.home.sections[0], id: 'set-builder', type: 'set_builder' as never })
  assert.deepEqual(normalizeAppearance(old).home.sections.map((s) => s.type), defaultAppearance().home.sections.map((s) => s.type))
})
