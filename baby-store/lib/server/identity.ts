import crypto from 'node:crypto'
import { db, parseJson } from './db'
import { defaultAppearanceForStore } from './appearance'
import { createBackup } from './backup'
import { bumpCacheVersion } from './cache'
import { DEFAULT_CATEGORIES, DEFAULT_FAQS, DEFAULT_PAGES, DEFAULT_TAG_GROUPS } from './default-content'
import type { Appearance, StoreSettings } from '../shared/types'

/**
 * التحويل من هوية المتجر السابقة (ملابس مواليد) إلى «زهر» (عطور وتجميل).
 * يعمل مرة واحدة عند أول تشغيل، وفقط إذا كانت الهوية المنشورة ما زالت هي السابقة.
 * لا يحذف شيئاً: تؤخذ نسخة احتياطية، وتُؤرشف الهوية السابقة، وتُخفى أقسامها، وتصبح منتجاتها التجريبية مسودات.
 * لا يمس الطلبات والعملاء ووسائل التحويل والعملات والشحن، ولا الصفحات والأسئلة التي عدّلها المالك.
 */
export const IDENTITY = 'zuhr'

const OLD_BRAND = 'غيمة'
const OLD_CATEGORIES = ['baby-clothes', 'baby-sets', 'accessories', 'gifts', 'essentials']
const OLD_TAGS = ['age-0-3', 'age-3-6', 'age-6-12', 'age-12-24', 'occ-welcome', 'occ-aqiqah', 'for-girls', 'for-boys']
/** بصمة النصوص الافتراضية السابقة: الصفحة تُحدّث فقط إن لم يعدلها المالك */
const OLD_PAGES: Record<string, string> = {
  about: '0de961fedde1b8c2',
  'how-to-order': '0b445dc317fa50f1',
  shipping: '16c599f94ba0206a',
  returns: '9ee498f60c15f926',
}
const OLD_FAQ = 'هل يمكن كتابة اسم المولود على المنتج؟'
const NEW_FAQ = 'كيف أختار العطر المناسب؟'

const marks = (list: unknown[]) => list.map(() => '?').join(',')
const print = (s: string) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16)

export async function applyIdentity() {
  const d = db()
  if ((await d.prepare("SELECT value FROM meta WHERE key='identity'").get<{ value: string }>())?.value === IDENTITY) return
  const row = await d.prepare("SELECT data FROM appearance_versions WHERE status='published' ORDER BY id DESC LIMIT 1").get<{ data: string }>()
  const old = parseJson<Partial<Appearance> | null>(row?.data, null)
  if (old?.brand?.name === OLD_BRAND) await convert(old)
  await d.prepare("INSERT INTO meta(key,value) VALUES('identity',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(IDENTITY)
}

async function convert(old: Partial<Appearance>) {
  const d = db()
  await createBackup('before-zuhr')

  await d.prepare(`UPDATE categories SET visible=0 WHERE slug IN (${marks(OLD_CATEGORIES)})`).run(...OLD_CATEGORIES)
  for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
    await d.prepare('INSERT INTO categories(name,slug,description,sort) VALUES(?,?,?,?) ON CONFLICT(slug) DO NOTHING').run(c.name, c.slug, c.description, i)
  }

  await d.prepare(`UPDATE tags SET visible=0 WHERE slug IN (${marks(OLD_TAGS)})`).run(...OLD_TAGS)
  await d.prepare("UPDATE tag_groups SET show_in_filters=0 WHERE slug='age'").run()
  for (const [gi, g] of DEFAULT_TAG_GROUPS.entries()) {
    await d.prepare('INSERT INTO tag_groups(name,slug,kind,sort) VALUES(?,?,?,?) ON CONFLICT(slug) DO NOTHING').run(g.name, g.slug, g.kind, gi)
    const gid = (await d.prepare('SELECT id FROM tag_groups WHERE slug=?').get<{ id: number }>(g.slug))!.id
    for (const [ti, [name, slug]] of g.tags.entries()) {
      await d.prepare('INSERT INTO tags(group_id,name,slug,sort) VALUES(?,?,?,?) ON CONFLICT(slug) DO UPDATE SET name=excluded.name, sort=excluded.sort').run(gid, name, slug, ti)
    }
  }

  await d.prepare("UPDATE products SET status='draft' WHERE is_demo=1 AND status='published'").run()
  await d.prepare('UPDATE gift_wraps SET image_id=NULL WHERE is_demo=1').run()

  for (const p of DEFAULT_PAGES) {
    if (!OLD_PAGES[p.slug]) continue
    const cur = await d.prepare('SELECT id, content FROM pages WHERE slug=?').get<{ id: number; content: string }>(p.slug)
    if (cur && print(cur.content) === OLD_PAGES[p.slug]) await d.prepare('UPDATE pages SET content=? WHERE id=?').run(p.content, cur.id)
  }
  const faq = DEFAULT_FAQS.find((f) => f.question === NEW_FAQ)!
  await d.prepare('UPDATE faqs SET question=?, answer=? WHERE question=?').run(faq.question, faq.answer, OLD_FAQ)
  await d.prepare("UPDATE faqs SET category=? WHERE category='الهدايا والتخصيص'").run(faq.category)

  // بادئة الأرقام الجديدة للطلبات والمنتجات القادمة فقط (الأرقام السابقة لا تتغير)
  const s = await d.prepare("SELECT value FROM settings WHERE key='store'").get<{ value: string }>()
  const store = parseJson<Partial<StoreSettings> | null>(s?.value, null)
  if (store) {
    if (store.orderPrefix === 'GH') store.orderPrefix = 'ZR'
    if (store.skuPrefix === 'GH') store.skuPrefix = 'ZR'
    await d.prepare("UPDATE settings SET value=? WHERE key='store'").run(JSON.stringify(store))
  }

  const next = await defaultAppearanceForStore()
  if (old.footer?.social) next.footer.social = { ...next.footer.social, ...old.footer.social }
  await d.prepare("UPDATE appearance_versions SET status='archived', note=COALESCE(note, 'هوية غيمة السابقة') WHERE status IN ('published','draft')").run()
  await d.prepare("INSERT INTO appearance_versions(status,data,note,published_at) VALUES('published',?,'هوية زهر',datetime('now'))").run(JSON.stringify(next))
  await bumpCacheVersion()
}
