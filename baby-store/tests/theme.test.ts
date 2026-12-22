// اختبارات سمات المتجر وتوافق نسخ المظهر القديمة
import { test } from 'node:test'
import assert from 'node:assert/strict'

test('نسخ المظهر المحفوظة قبل ألوان الخلفية الداكنة تبقى مقروءة، والأقسام الملغاة تُستبعد', async () => {
  const { normalizeAppearance, defaultAppearance, contrastRatio, THEME_PRESETS } = await import('../lib/shared/theme')
  const old = JSON.parse(JSON.stringify(defaultAppearance()))
  delete old.theme.dark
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

test('المودان: المظهر القديم يبقى كما هو للزوار، والمحفوظ بمودين لا يتغير، وCSS يحترم اختيار الزائر', async () => {
  process.env.PGLITE_DIR = 'memory://'
  const { normalizeAppearance, defaultAppearance, THEME_PRESETS } = await import('../lib/shared/theme')
  const { themeCss } = await import('../lib/server/theme-css')
  const one = (colors: object) => {
    const a = JSON.parse(JSON.stringify(defaultAppearance()))
    a.theme = { preset: 'custom', colors, radius: 20 }
    return normalizeAppearance(a).theme
  }
  const wine = { ...THEME_PRESETS[0].colors, bg: '#65081F' }
  const d = one(wine)
  assert.equal(d.mode, 'dark')
  assert.deepEqual(d.dark, { preset: 'custom', colors: wine })
  assert.equal(d.radius, 20)
  const l = one(THEME_PRESETS[1].colors)
  assert.equal(l.mode, 'light')
  assert.equal(l.colors.bg, '#FFFBF8')
  const a = normalizeAppearance({ theme: { ...d, mode: 'auto', colors: THEME_PRESETS[2].colors } })
  assert.deepEqual(normalizeAppearance(JSON.parse(JSON.stringify(a))), a)
  const css = await themeCss(a)
  assert.match(css, /prefers-color-scheme:dark\)\{:root:not\(\[data-mode=light\]\)/)
  assert.ok(css.includes('#6A3340') && css.includes('#65081F'))
  const fixed = await themeCss({ ...a, theme: { ...a.theme, mode: 'dark' } })
  assert.ok(!fixed.includes('data-mode') && !fixed.includes('#6A3340') && fixed.includes('#65081F'))
})
