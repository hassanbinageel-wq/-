import type { PdfTable } from '../shared/types'

// يرسم الجدول على صفحات A4 ثم يجمعها في ملف PDF. الرسم بالمتصفح نفسه ليبقى الخط العربي واتجاهه سليماً على كل جهاز.
const W = 1240
const H = 1754
const SCALE = 1.6
const PAD = 60
const FONT = "'Riyal Sign', 'IBM Plex Sans Arabic', sans-serif"
const C = { brand: '#6b1c34', text: '#35121c', muted: '#75565d', line: '#eadfd9', zebra: '#faf6f3', sum: '#f7e9e6' }

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = () => ok(null)
    i.src = src
  })

/** يقسم النص على سطرين بحد أقصى */
function wrap(x: CanvasRenderingContext2D, text: string, width: number): string[] {
  if (x.measureText(text).width <= width) return [text]
  const lines: string[] = ['']
  for (const word of text.split(' ')) {
    const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word
    if (x.measureText(next).width <= width) lines[lines.length - 1] = next
    else if (lines.length < 2 && lines[0]) lines.push(word)
    else lines[lines.length - 1] = next
  }
  return lines.map((l) => {
    let s = l
    while (s.length > 1 && x.measureText(s === l ? s : `${s}…`).width > width) s = s.slice(0, -1)
    return s === l ? s : `${s}…`
  })
}

export async function buildPdf(t: PdfTable): Promise<Blob> {
  await Promise.all([400, 700].map((w) => document.fonts.load(`${w} 20px ${FONT}`, 'زهر 125 \u20C1')))
  const logo = await loadImage('/brand/zuhr-logo-dark.svg')
  const canvas = document.createElement('canvas')
  canvas.width = W * SCALE
  canvas.height = H * SCALE
  const x = canvas.getContext('2d')!
  x.scale(SCALE, SCALE)
  x.direction = 'rtl'
  x.textAlign = 'right'
  x.textBaseline = 'middle'
  const font = (size: number, bold = false) => (x.font = `${bold ? 700 : 400} ${size}px ${FONT}`)

  const full = t.cols.reduce((a, c) => a + c.w, 0)
  let right = W - PAD
  const cols = t.cols.map((c) => {
    const w = (c.w / full) * (W - PAD * 2)
    const o = { right: right - 10, w: w - 16 }
    right -= w
    return o
  })
  font(18)
  const rows = t.rows.map((r) => r.map((v, i) => wrap(x, v, cols[i].w)))
  const height = (r: string[][]) => (r.some((c) => c.length > 1) ? 66 : 44)
  const TOP = 190
  const HEAD = 46
  const FOOT = H - 80
  const sumH = 54 + t.notes.length * 34

  // توزيع الأسطر على الصفحات، والإجمالي لا ينفصل عن آخر سطر
  const pages: { rows: string[][][]; sum: boolean }[] = []
  let cur: string[][][] = []
  let y = TOP + HEAD
  rows.forEach((r, i) => {
    const need = height(r) + (i === rows.length - 1 ? sumH : 0)
    if (y + need > FOOT && cur.length) {
      pages.push({ rows: cur, sum: false })
      cur = []
      y = TOP + HEAD
    }
    cur.push(r)
    y += height(r)
  })
  pages.push({ rows: cur, sum: true })

  const jpegs: Uint8Array[] = []
  for (const [n, p] of pages.entries()) {
    x.fillStyle = '#fff'
    x.fillRect(0, 0, W, H)
    if (logo?.width) {
      const h = 76
      x.drawImage(logo, PAD, 56, (logo.width / logo.height) * h, h)
    }
    x.fillStyle = C.text
    font(34, true)
    x.fillText(t.title, W - PAD, 78)
    x.fillStyle = C.muted
    font(18)
    x.fillText(t.date, W - PAD, 122)
    y = TOP
    x.fillStyle = C.brand
    x.beginPath()
    x.roundRect(PAD, y, W - PAD * 2, HEAD, 10)
    x.fill()
    x.fillStyle = '#fff'
    font(18, true)
    t.cols.forEach((c, i) => x.fillText(wrap(x, c.label, cols[i].w)[0], cols[i].right, y + HEAD / 2))
    y += HEAD
    p.rows.forEach((r, i) => {
      const h = height(r)
      if (i % 2) {
        x.fillStyle = C.zebra
        x.fillRect(PAD, y, W - PAD * 2, h)
      }
      x.fillStyle = C.text
      r.forEach((lines, k) => {
        font(18, k === 0)
        lines.forEach((l, j) => x.fillText(l, cols[k].right, y + h / 2 + (j - (lines.length - 1) / 2) * 26))
      })
      x.fillStyle = C.line
      x.fillRect(PAD, y + h - 1, W - PAD * 2, 1)
      y += h
    })
    if (p.sum) {
      y += 6
      x.fillStyle = C.sum
      x.beginPath()
      x.roundRect(PAD, y, W - PAD * 2, 48, 10)
      x.fill()
      x.fillStyle = C.brand
      font(19, true)
      t.total.forEach((v, i) => v && x.fillText(v, cols[i].right, y + 25))
      y += 48
      x.fillStyle = C.muted
      font(17)
      for (const s of t.notes) x.fillText(s, W - PAD - 10, (y += 34) - 10)
    }
    x.fillStyle = C.muted
    font(16)
    x.fillText(t.store, W - PAD, H - 46)
    x.textAlign = 'left'
    x.fillText(`صفحة ${n + 1} من ${pages.length}`, PAD, H - 46)
    x.textAlign = 'right'
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.88))
    if (!blob) throw new Error('تعذر إنشاء الملف في هذا المتصفح')
    jpegs.push(new Uint8Array(await blob.arrayBuffer()))
  }
  return wrapPdf(jpegs, canvas.width, canvas.height)
}

/** ملف PDF فيه صورة لكل صفحة A4 */
function wrapPdf(images: Uint8Array[], w: number, h: number): Blob {
  const enc = new TextEncoder()
  const parts: Uint8Array<ArrayBuffer>[] = []
  const offsets: number[] = []
  let size = 0
  const put = (d: string | Uint8Array) => {
    const b = new Uint8Array(typeof d === 'string' ? enc.encode(d) : d)
    parts.push(b)
    size += b.length
  }
  const obj = (id: number, body: string, stream?: Uint8Array | string) => {
    offsets[id] = size
    put(`${id} 0 obj\n${body}\n`)
    if (stream !== undefined) {
      put('stream\n')
      put(stream)
      put('\nendstream\n')
    }
    put('endobj\n')
  }
  put('%PDF-1.4\n')
  const pw = 595.28
  const ph = 841.89
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>')
  obj(2, `<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`)
  images.forEach((img, i) => {
    const id = 3 + i * 3
    const draw = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`)
    obj(id + 1, `<< /Length ${draw.length} >>`, draw)
    obj(id + 2, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>`, img)
  })
  const start = size
  put(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}
