// صور البيانات التجريبية: ملفات ثابتة في public/demo (تُرفع مع المشروع)
// فتعمل البيانات التجريبية دون رفع صور إلى قاعدة البيانات. تُحذف سجلاتها مع البيانات التجريبية.
import fs from 'node:fs'
import path from 'node:path'
import { db } from '../lib/server/db'

const WIDTHS = [400, 800]

/** يسجل الصورة public/demo/photo-<name>-<width>.webp، والنسبة = الارتفاع ÷ العرض */
export async function demoPhoto(name: string, purpose = 'product', ratio = 1.25): Promise<number> {
  for (const w of WIDTHS) {
    const file = path.join(process.cwd(), 'public', 'demo', `photo-${name}-${w}.webp`)
    if (!fs.existsSync(file)) throw new Error(`صورة تجريبية ناقصة: ${file}`)
  }
  const largest = WIDTHS[WIDTHS.length - 1]
  const r = await db()
    .prepare(
      "INSERT INTO media(kind,path,ext,mime,width,height,sizes,bytes,original_name,purpose,is_demo) VALUES('public',?,'webp','image/webp',?,?,?,0,?,?,1) RETURNING id",
    )
    .get<{ id: number }>(`static/demo/photo-${name}`, largest, Math.round(largest * ratio), JSON.stringify(WIDTHS), `${name}.webp`, purpose)
  return r!.id
}
