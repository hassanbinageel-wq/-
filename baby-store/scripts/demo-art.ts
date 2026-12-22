// رسومات تجريبية لمنتجات العطور والتجميل (بدون أسماء علامات تجارية) — تُستبدل بصور المنتجات الفعلية
export type Art =
  | 'cube' | 'tall' | 'round' | 'arch' | 'travel' | 'lipstick' | 'palette' | 'mascara' | 'compact' | 'serum' | 'jar' | 'tube' | 'lotion' | 'mist' | 'gift'

const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
  const [x, y] = [p(a), p(b)]
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
const lighten = (c: string, t: number) => mix(c, '#ffffff', t)
const darken = (c: string, t: number) => mix(c, '#1d060d', t)

let uid = 0
const grad = (stops: [number, string, number?][], vertical = false) => {
  const id = `g${++uid}`
  return {
    def: `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`,
    url: `url(#${id})`,
  }
}
const metal = (c: string) => grad([[0, darken(c, 0.35)], [0.16, lighten(c, 0.45)], [0.34, c], [0.62, darken(c, 0.12)], [0.8, lighten(c, 0.35)], [1, darken(c, 0.4)]])
const solid = (c: string) => grad([[0, darken(c, 0.32)], [0.2, lighten(c, 0.22)], [0.45, c], [0.85, darken(c, 0.14)], [1, darken(c, 0.38)]])
const glass = (c: string) => grad([[0, darken(c, 0.24)], [0.1, lighten(c, 0.5)], [0.3, lighten(c, 0.12)], [0.7, c], [0.92, lighten(c, 0.34)], [1, darken(c, 0.24)]])
const rect = (cx: number, y: number, w: number, h: number, r: number, fill: string, extra = '') => `<rect x="${cx - w / 2}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`
const shine = (x: number, y: number, w: number, h: number, o = 0.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="#fff" opacity="${o}"/>`

/** زهرة الشعار كعلامة على العبوات بدل أي اسم تجاري */
export function bloom(cx: number, cy: number, r: number, color: string, sw = 3, o = 1, core = true): string {
  const k = r / 46
  const p = Array.from({ length: 6 }, (_, i) => `<path transform="rotate(${i * 60})" d="M0 -7.4C-24 -21.2 -13.8 -39.6 0 -46C13.8 -39.6 24 -21.2 0 -7.4Z"/>`).join('')
  return `<g transform="translate(${cx} ${cy}) scale(${k})" fill="none" stroke="${color}" stroke-width="${sw / k}" stroke-linejoin="round" opacity="${o}">${p}${core ? `<circle r="4" fill="${color}" stroke="none"/>` : ''}</g>`
}
const label = (cx: number, cy: number, r: number, color: string) => `${bloom(cx, cy, r, color, 3)}<rect x="${cx - r}" y="${cy + r + 16}" width="${r * 2}" height="3" rx="1.5" fill="${color}" opacity=".75"/><rect x="${cx - r * 0.55}" y="${cy + r + 30}" width="${r * 1.1}" height="3" rx="1.5" fill="${color}" opacity=".5"/>`

/** عبوة مرسومة قاعدتها عند (0,0) وتمتد للأعلى */
export function item(a: Art, c: string, acc: string): { svg: string; w: number; h: number } {
  const d: string[] = []
  const use = (g: { def: string; url: string }) => (d.push(g.def), g.url)
  const gold = use(metal(acc))
  const g = use(glass(c))
  const body = use(solid(c))
  const ink = lighten(c, 0.86)
  const out = (w: number, h: number, s: string) => ({ svg: `<defs>${d.join('')}</defs>${s}`, w, h })
  switch (a) {
    case 'cube':
      return out(300, 470, rect(0, -330, 300, 330, 26, lighten(c, 0.62), 'opacity=".95"') + rect(0, -312, 264, 280, 14, g) + rect(0, -312, 264, 60, 14, lighten(c, 0.42), 'opacity=".55"') + rect(0, -356, 84, 30, 5, gold) + rect(0, -470, 128, 118, 12, use(solid(darken(c, 0.55)))) + shine(-120, -290, 12, 230, 0.55) + shine(-52, -458, 9, 92, 0.28) + label(0, -190, 44, ink))
    case 'tall':
      return out(210, 580, rect(0, -430, 210, 430, 30, lighten(c, 0.6)) + rect(0, -412, 178, 378, 18, g) + rect(0, -458, 74, 32, 5, gold) + rect(0, -580, 100, 126, 14, gold) + shine(-78, -388, 11, 320, 0.5) + label(0, -240, 38, ink))
    case 'round': {
      return out(340, 480, `<circle cx="0" cy="-170" r="170" fill="${lighten(c, 0.62)}"/><circle cx="0" cy="-168" r="146" fill="${g}"/>` + `<path d="M-108 -238a126 126 0 0 1 82 -62" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" opacity=".55"/>` + rect(0, -14, 150, 16, 7, lighten(c, 0.5)) + rect(0, -366, 78, 34, 6, gold) + `<circle cx="0" cy="-416" r="58" fill="${gold}"/><circle cx="-18" cy="-436" r="13" fill="#fff" opacity=".55"/>` + label(0, -184, 48, ink))
    }
    case 'arch':
      return out(270, 520, `<path d="M-135 0V-250a135 135 0 0 1 270 0V0Z" fill="${lighten(c, 0.6)}"/><path d="M-115 -26V-250a115 115 0 0 1 230 0V-26Z" fill="${g}"/>` + rect(0, -414, 76, 34, 5, gold) + rect(0, -520, 112, 110, 56, use(solid(darken(c, 0.5)))) + shine(-96, -262, 11, 200, 0.5) + label(0, -200, 44, ink))
    case 'travel':
      return out(110, 480, rect(0, -480, 100, 200, 14, gold) + rect(0, -286, 110, 286, 14, body) + rect(0, -292, 110, 10, 2, darken(acc, 0.3)) + shine(-38, -262, 8, 230, 0.4) + bloom(0, -150, 30, acc, 3))
    case 'lipstick':
      return out(130, 470, `<path d="M-42 -290V-410q4 -44 84 -60V-290Z" fill="${body}"/><path d="M-42 -410q4 -44 84 -60q-8 46 -84 60Z" fill="${lighten(c, 0.3)}"/>` + rect(0, -308, 100, 100, 5, gold) + rect(0, -216, 130, 216, 12, use(solid('#3f0d1d'))) + rect(0, -216, 130, 14, 3, gold) + shine(-46, -186, 9, 160, 0.3) + bloom(0, -104, 26, acc, 3))
    case 'mascara':
      return out(320, 520, `<g transform="translate(-60 0)">${rect(0, -520, 84, 270, 20, use(solid(c)))}${rect(0, -254, 84, 14, 2, gold)}${rect(0, -242, 84, 242, 18, use(solid(darken(c, 0.25))))}${shine(-28, -500, 7, 226, 0.35)}${bloom(0, -124, 24, acc, 3)}</g><g transform="translate(74 0)">${rect(0, -190, 74, 190, 16, use(solid(c)))}${rect(0, -206, 40, 18, 3, gold)}${rect(0, -322, 9, 120, 4, darken(acc, 0.4))}<path d="M-15 -470q15 -18 30 0l4 146q-19 14 -38 0Z" fill="${darken(c, 0.5)}"/>${Array.from({ length: 14 }, (_, i) => `<path d="M-21 ${-462 + i * 10}h42" stroke="${darken(c, 0.7)}" stroke-width="3"/>`).join('')}</g>`)
    case 'palette': {
      const tones = [lighten(c, 0.55), acc, lighten(c, 0.3), c, darken(acc, 0.25), darken(c, 0.3)]
      return out(440, 410, rect(0, -410, 440, 200, 20, use(solid('#3f0d1d'))) + rect(0, -394, 408, 170, 10, use(grad([[0, '#fff'], [0.5, '#efe3dc'], [1, '#fff']]))) + `<path d="M-150 -240L-60 -380M-110 -240L-20 -380" stroke="#fff" stroke-width="14" opacity=".8"/>` + rect(0, -204, 440, 204, 20, use(solid('#541528'))) + rect(0, -212, 120, 12, 4, gold) + tones.map((t, i) => rect(-135 + (i % 3) * 135, i < 3 ? -186 : -98, 118, 76, 8, use(grad([[0, lighten(t, 0.16)], [1, darken(t, 0.1)]], true)), `stroke="${darken('#541528', 0.4)}" stroke-width="3"`)).join(''))
    }
    case 'compact':
      return out(360, 420, `<circle cx="0" cy="-240" r="180" fill="${gold}"/><circle cx="0" cy="-240" r="160" fill="${use(grad([[0, '#fff'], [0.55, '#eee1da'], [1, '#fff']]))}"/><path d="M-90 -160L20 -340M-40 -150L70 -330" stroke="#fff" stroke-width="16" opacity=".85"/><ellipse cx="0" cy="-62" rx="180" ry="62" fill="${darken(acc, 0.3)}"/><ellipse cx="0" cy="-76" rx="180" ry="62" fill="${gold}"/><ellipse cx="0" cy="-80" rx="154" ry="48" fill="${use(grad([[0, darken(c, 0.08)], [0.5, lighten(c, 0.2)], [1, c]]))}"/>` + `<g transform="translate(0 -80) scale(1 .34)">${bloom(0, 0, 92, darken(c, 0.16), 4)}</g>`)
    case 'serum':
      return out(190, 520, rect(0, -340, 190, 340, 24, g) + `<path d="M-95 -316q0 -24 24 -24h142q24 0 24 24l-60 -10h-70Z" fill="${lighten(c, 0.3)}"/>` + rect(0, -200, 190, 140, 0, '#FFFaf6', 'opacity=".95"') + rect(0, -376, 92, 40, 6, gold) + rect(0, -520, 62, 150, 30, use(solid('#3f0d1d'))) + shine(-78, -310, 10, 280, 0.45) + label(0, -146, 30, '#541528'))
    case 'jar':
      return out(340, 270, rect(0, -190, 340, 190, 40, lighten(c, 0.55)) + rect(0, -176, 312, 152, 28, g) + rect(0, -270, 330, 92, 18, gold) + shine(-140, -258, 10, 66, 0.5) + shine(-136, -160, 10, 112, 0.45) + bloom(0, -98, 42, ink, 3))
    case 'tube':
      return out(190, 520, `<path d="M-95 -520h190l-18 420h-154Z" fill="${body}"/>` + rect(0, -530, 200, 22, 4, darken(c, 0.12)) + rect(0, -104, 158, 104, 14, gold) + shine(-66, -490, 10, 360, 0.4) + label(0, -320, 36, acc === c ? '#fff' : '#541528'))
    case 'lotion':
      return out(230, 560, rect(0, -380, 230, 380, 42, body) + rect(0, -414, 90, 40, 6, gold) + rect(0, -476, 34, 66, 4, gold) + `<path d="M-30 -520h118q22 0 22 22v14h-26q-6 -10 -20 -10h-94Z" fill="${gold}"/>` + shine(-90, -340, 12, 290, 0.4) + label(0, -200, 44, '#541528'))
    case 'mist':
      return out(170, 560, rect(0, -400, 170, 400, 34, lighten(c, 0.5)) + rect(0, -352, 146, 334, 22, g) + rect(0, -430, 70, 34, 5, gold) + rect(0, -560, 120, 136, 18, use(solid('#fff8f3'))) + shine(-66, -350, 10, 290, 0.5) + label(0, -200, 36, ink))
    case 'gift':
      return out(400, 400, rect(0, -290, 380, 290, 12, use(solid(c))) + rect(0, -340, 410, 78, 12, use(solid(lighten(c, 0.08)))) + rect(0, -340, 56, 340, 0, gold) + `<path d="M0 -340C-60 -440 -150 -430 -140 -372C-134 -338 -50 -336 0 -340C50 -336 134 -338 140 -372C150 -430 60 -440 0 -340Z" fill="none" stroke="${acc}" stroke-width="26" stroke-linejoin="round"/><circle cx="0" cy="-342" r="22" fill="${darken(acc, 0.2)}"/>` + shine(-176, -262, 8, 240, 0.18) + bloom(-108, -140, 42, acc, 3))
  }
}

const shadow = (x: number, y: number, w: number, o = 0.3) => `<ellipse cx="${x}" cy="${y}" rx="${w * 0.62}" ry="${Math.max(12, w * 0.07)}" fill="#2a0712" opacity="${o}" filter="url(#blur)"/>`
const put = (a: Art, c: string, acc: string, x: number, y: number, s = 1) => {
  const it = item(a, c, acc)
  return shadow(x, y + 2, it.w * s, 0.34) + `<g transform="translate(${x} ${y}) scale(${s})">${it.svg}</g>`
}
const BLUR = '<filter id="blur" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="12"/></filter>'

function backdrop(w: number, h: number, bg: string, floor: number): string {
  const wall = grad([[0, lighten(bg, 0.35)], [1, bg]], true)
  const ground = grad([[0, darken(bg, 0.1)], [1, lighten(bg, 0.18)]], true)
  return `<defs>${BLUR}${wall.def}${ground.def}</defs><rect width="${w}" height="${h}" fill="${wall.url}"/><rect y="${floor}" width="${w}" height="${h - floor}" fill="${ground.url}"/>`
}

/** صورة منتج 4:5 */
export function demoSvg(a: Art, color: string, accent: string, bg: string): string {
  const it = item(a, color, accent)
  const s = Math.min(1.12, 640 / it.h, 520 / it.w)
  const pod = Math.max(it.w * s + 110, 360)
  const top = grad([[0, lighten(bg, 0.5)], [1, lighten(bg, 0.2)]])
  const side = grad([[0, darken(bg, 0.16)], [0.35, lighten(bg, 0.3)], [1, darken(bg, 0.2)]])
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">${backdrop(800, 1000, bg, 760)}<defs>${top.def}${side.def}</defs>
  ${bloom(400, 420, 330, '#ffffff', 2.5, 0.5, false)}
  <path d="M${400 - pod / 2} 830v70a${pod / 2} 34 0 0 0 ${pod} 0v-70Z" fill="${side.url}"/><ellipse cx="400" cy="830" rx="${pod / 2}" ry="34" fill="${top.url}"/>
  ${put(a, color, accent, 400, 838, s)}</svg>`
}

/** صورة قسم */
export function categorySvg(items: [Art, string, string, number, number, number][], bg: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="900" viewBox="0 0 800 900">${backdrop(800, 900, bg, 690)}${bloom(400, 380, 320, '#ffffff', 2.5, 0.45, false)}${items.map(([a, c, acc, x, y, s]) => put(a, c, acc, x, y, s)).join('')}</svg>`
}

/** صورة الواجهة الرئيسية داخل الإطار المقوّس */
export function heroSvg(items: [Art, string, string, number, number, number][], bg: string): string {
  const side = grad([[0, darken(bg, 0.2)], [0.35, lighten(bg, 0.32)], [1, darken(bg, 0.24)]])
  const top = grad([[0, lighten(bg, 0.55)], [1, lighten(bg, 0.22)]])
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1320" viewBox="0 0 1200 1320">${backdrop(1200, 1320, bg, 1000)}<defs>${side.def}${top.def}</defs>
  ${bloom(600, 520, 500, '#ffffff', 3, 0.6, false)}
  <path d="M110 1130v110a490 70 0 0 0 980 0v-110Z" fill="${side.url}"/><ellipse cx="600" cy="1130" rx="490" ry="70" fill="${top.url}"/>
  ${items.map(([a, c, acc, x, y, s]) => put(a, c, acc, x, y, s)).join('')}</svg>`
}
