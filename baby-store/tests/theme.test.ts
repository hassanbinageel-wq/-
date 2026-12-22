// اختبارات سمات المتجر وتوافق نسخ المظهر القديمة
import { test } from 'node:test'
import assert from 'node:assert/strict'

test('نسخ المظهر المحفوظة قبل ألوان الخلفية الداكنة تبقى مقروءة، والأقسام الملغاة تُستبعد', async () => {
  const { normalizeAppearance, defaultAppearance, contrastRatio, THEME_PRESETS } = await import('../lib/shared/theme')
  const old = JSON.parse(JSON.stringify(defaultAppearance()))
  delete old.theme.colors.onBg
  delete old.theme.colors.onBgMuted
  Object.assign(old.theme.colors, { bg: '#FFF9F4', text: '#3A2E3F', muted: '#6B5E6E' })
  old.home.sections.unshift({ id: 'rail', type: 'rail', enabled: true })
  const a = normalizeAppearance(old)
  assert.equal(a.theme.colors.onBg, '#3A2E3F')
  assert.ok(!a.home.sections.some((s) => (s.type as string) === 'rail'))
  for (const { key, colors: c } of THEME_PRESETS) {
    for (const [f, b] of [[c.onBg, c.bg], [c.onBgMuted, c.bg], [c.text, c.surface], [c.muted, c.surface], [c.muted, c.soft], [c.onPrimary, c.primary], [c.sale, c.surface]]) {
      assert.ok(contrastRatio(f, b) >= 4.5, `${key}: ${f} على ${b}`)
    }
  }
})
