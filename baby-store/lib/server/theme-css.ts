import type { Appearance, ThemeColors } from '../shared/types'
import { FONTS, contrastRatio, isDark, paletteOf } from '../shared/theme'
import { getMedia } from './media'

const ARABIC_RANGE =
  'U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC'
const LATIN_RANGE =
  'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD'

const BUNDLED: Record<string, { family: string; file: string }> = {
  tajawal: { family: 'Tajawal', file: 'tajawal' },
  almarai: { family: 'Almarai', file: 'almarai' },
  'ibm-plex': { family: 'IBM Plex Sans Arabic', file: 'ibm-plex-sans-arabic' },
  cairo: { family: 'Cairo', file: 'cairo' },
}

function bundledFace(key: string): string {
  const f = BUNDLED[key]
  if (!f) return ''
  return (key === 'ibm-plex' ? [400, 500, 700] : [400, 700])
    .flatMap((w) => [
      `@font-face{font-family:'${f.family}';font-style:normal;font-weight:${w};font-display:swap;src:url(/fonts/${f.file}-arabic-${w}-normal.woff2) format('woff2');unicode-range:${ARABIC_RANGE}}`,
      `@font-face{font-family:'${f.family}';font-style:normal;font-weight:${w};font-display:swap;src:url(/fonts/${f.file}-latin-${w}-normal.woff2) format('woff2');unicode-range:${LATIN_RANGE}}`,
    ])
    .join('\n')
}

const safeName = (s: string) => (s || '').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 60)
const HEX = /^#[0-9a-fA-F]{3,8}$/

function familyOf(key: string, a: Appearance): string {
  if (key === 'custom') return `'StoreCustomFont', '${safeName(a.theme.customFontName)}', 'IBM Plex Sans Arabic'`
  if (key === 'system') return 'system-ui'
  return `'${FONTS.find((f) => f.key === key)?.family || 'IBM Plex Sans Arabic'}'`
}

function palette(raw: ThemeColors, side: 'light' | 'dark'): string {
  const c = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, HEX.test(v) ? v : '#888888'])) as ThemeColors
  // على خلفية داكنة يصبح اللون الفاتح لون الأزرار والروابط، وداخل البطاقات البيضاء يبقى اللون الأساسي
  const dark = isDark(c.bg)
  const onAccent = contrastRatio(c.bg, c.accent) >= 4.5 ? c.bg : c.text
  const ground = dark
    ? { primary: c.accent, onPrimary: onAccent, sale: c.accent }
    : { primary: c.primary, onPrimary: c.onPrimary, sale: c.sale }
  return `
  --if-light:${side === 'light' ? 'inline-flex' : 'none'};--if-dark:${side === 'dark' ? 'inline-flex' : 'none'};
  --c-bg:${c.bg};--c-surface:${c.surface};--c-accent:${c.accent};--c-on-accent:${onAccent};
  --c-pink:${c.pink};--c-blue:${c.blue};--c-green:${c.green};--c-yellow:${c.yellow};
  --s-soft:${c.soft};--s-text:${c.text};--s-muted:${c.muted};--s-primary:${c.primary};--s-on-primary:${c.onPrimary};--s-border:${c.border};--s-sale:${c.sale};
  --g-soft:color-mix(in srgb,${c.bg} 88%,${c.onBg});--g-text:${c.onBg};--g-muted:${c.onBgMuted};--g-primary:${ground.primary};--g-on-primary:${ground.onPrimary};--g-border:color-mix(in srgb,${c.accent} 32%,${c.bg});--g-sale:${ground.sale};
  --c-deep:${dark ? `color-mix(in srgb,${c.bg} 82%,#000)` : c.soft};
  --g-accent:${dark ? c.accent : c.primary};${dark ? '--hero-mask:initial;--hero-text-gap:initial;--hero-h:initial;--hero-pad:initial;--hero-radius:initial;' : '--hero-mask:none;--hero-text-gap:1.2rem;--hero-h:47svh;--hero-pad:1.6rem 3.2rem;--hero-radius:var(--radius-lg);'}
`
}

/** CSS للهوية: الخطوط والألوان (تُضمن داخل <style> في رأس الصفحة) */
export async function themeCss(a: Appearance): Promise<string> {
  const parts: string[] = []
  const used = new Set([a.theme.fontBody, a.theme.fontHeading, 'ibm-plex'])
  for (const k of used) if (BUNDLED[k]) parts.push(bundledFace(k))
  if (used.has('custom')) {
    const m = await getMedia(a.theme.customFontId)
    const name = safeName(a.theme.customFontName)
    const fmt = m ? ({ woff2: 'woff2', woff: 'woff', otf: 'opentype', ttf: 'truetype' } as Record<string, string>)[m.ext] : null
    const src = [`local('${name}')`, m && m.kind === 'public' ? `url(/media/${m.path}.${m.ext}) format('${fmt}')` : null].filter(Boolean).join(', ')
    parts.push(`@font-face{font-family:'StoreCustomFont';font-style:normal;font-weight:100 900;font-display:swap;src:${src}}`)
  }
  const medium = a.theme.fontHeading === 'custom' || a.theme.fontHeading === 'ibm-plex'
  const light = palette(paletteOf(a.theme, 'light'), 'light')
  const dark = palette(paletteOf(a.theme, 'dark'), 'dark')
  // للشاشة فقط: الطباعة لها ألوانها الفاتحة في globals.css. واختيار الزائر (data-mode) يغلب إعداد جهازه
  parts.push(
    a.theme.mode === 'auto'
      ? `@media screen{:root{${light}}:root[data-mode=dark]{${dark}}}@media screen and (prefers-color-scheme:dark){:root:not([data-mode=light]){${dark}}}`
      : `@media screen{:root{${a.theme.mode === 'dark' ? dark : light}}}`,
  )
  parts.push(`:root{
  --radius:${Math.max(0, Math.min(32, a.theme.radius))}px;
  --font-body:'Riyal Sign', ${familyOf(a.theme.fontBody, a)}, system-ui, sans-serif;
  --font-heading:'Riyal Sign', ${familyOf(a.theme.fontHeading, a)}, system-ui, sans-serif;
  --heading-weight:${medium ? 500 : 700};
  --base-size:${Math.max(14, Math.min(19, a.theme.baseSize))}px;
  --card-aspect:${a.productCard.aspect};--card-fit:${a.productCard.fit};
  --cols-m:${a.productCard.columnsMobile};--cols-d:${a.productCard.columnsDesktop};
}`)
  return parts.join('\n')
}

/** خطوط لوحة التحكم (ثابتة) */
export function adminFontCss(): string {
  return bundledFace('ibm-plex')
}

/** ملفات الخط العربي الأساسية للتحميل المسبق: تقلّل تبدّل الخط بعد ظهور الصفحة (وما يسببه من تحرك العناصر) */
export function fontPreloads(a: Appearance): string[] {
  const out = new Set<string>()
  for (const k of [a.theme.fontBody, a.theme.fontHeading]) {
    // خط مخصص أو غير مضمّن: IBM Plex هو البديل في سلسلة الخطوط
    const f = BUNDLED[k] || (k === 'system' ? null : BUNDLED['ibm-plex'])
    if (!f) continue
    out.add(`/fonts/${f.file}-arabic-400-normal.woff2`)
    out.add(`/fonts/${f.file}-arabic-${f.file.startsWith('ibm') ? 500 : 700}-normal.woff2`)
  }
  return [...out]
}
