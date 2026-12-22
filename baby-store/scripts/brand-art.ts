// يرسم الصور الافتراضية للأقسام والواجهة (public/brand/art). تظهر حتى يرفع المالك صوره من لوحة التحكم.
// الاستخدام: npx tsx scripts/brand-art.ts
import fs from 'node:fs'
import sharp from 'sharp'
import { categorySvg, heroSvg } from './demo-art'

const G = '#D9AE86'
const W = '#6B1C34'
const OUT = 'public/brand/art'

const ART: [string, string, number[]][] = [
  ['women-perfumes', categorySvg([['round', '#D98A96', G, 300, 790, 1.12], ['tall', '#B4526A', G, 590, 800, 0.84]], '#F0DCD0'), [320, 640]],
  ['men-perfumes', categorySvg([['cube', '#7A4A3A', G, 330, 795, 1.12], ['travel', '#541528', G, 620, 800, 0.95]], '#E4D2C2'), [320, 640]],
  ['makeup', categorySvg([['palette', '#B65A68', G, 350, 760, 1.0], ['lipstick', '#A3243F', G, 660, 800, 0.86]], '#F3DEDA'), [320, 640]],
  ['skincare', categorySvg([['serum', '#C98B5E', G, 270, 790, 1.0], ['jar', '#E7C4B4', G, 545, 800, 0.98]], '#F1E4D8'), [320, 640]],
  ['body-hair', categorySvg([['lotion', '#F4E3D7', G, 290, 795, 1.05], ['mist', '#D08C99', G, 560, 800, 0.95]], '#EAD3C6'), [320, 640]],
  ['gift-sets', categorySvg([['gift', W, '#EBD2BD', 390, 800, 1.3]], '#F0DED0'), [320, 640]],
  ['hero-1', heroSvg([['tall', '#8E3049', G, 330, 1120, 1.05], ['arch', '#C98B5E', G, 860, 1125, 1.0], ['round', '#C46A7C', G, 600, 1165, 1.36]], '#EBD2BD'), [480, 900]],
  ['hero-2', heroSvg([['gift', W, '#EBD2BD', 470, 1130, 1.55], ['cube', '#A65A48', G, 880, 1160, 0.98]], '#F0DCD0'), [480, 900]],
]

async function main() {
  fs.mkdirSync(OUT, { recursive: true })
  for (const [name, svg, widths] of ART) for (const w of widths) await sharp(Buffer.from(svg)).resize({ width: w }).webp({ quality: 84 }).toFile(`${OUT}/${name}-${w}.webp`)
}
main()
