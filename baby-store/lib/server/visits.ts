import { db, hmac } from './db'
import { normalizeArabic, toLatinDigits } from '../shared/arabic'
import { suggest } from './catalog'
import { getSetting } from './settings'
import { localDay } from './admin/queries'
import type { Range } from './admin/stats'

// عدّاد زيارات داخلي: صف واحد لكل زائر في اليوم، بمعرّف عشوائي لا يرتبط باسمه أو رقمه، ولا يُحفظ عنوان IP.
const BOT = /(?<!cu)bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|monitor|curl|wget|python|axios|node-fetch/i

const today = async (at = new Date()) => localDay((await getSetting('store')).timezone || 'UTC', at)

/** خطوات رحلة الزائر بالترتيب، وكل خطوة تشمل ما قبلها */
export const VISIT_STEPS = ['product', 'cart', 'checkout', 'order'] as const
export type VisitStep = (typeof VISIT_STEPS)[number]

/** step بدون view: خطوة حدثت داخل الصفحة نفسها (إضافة للسلة، تأكيد طلب) فلا تُحسب مشاهدة */
export async function recordVisit(v: { visitor?: string | null; ip: string; ua: string; step?: VisitStep | null; view?: boolean }): Promise<boolean> {
  if (!v.ua || BOT.test(v.ua)) return false
  const day = await today()
  // متصفح يمنع التخزين: بصمة يومية لا يمكن عكسها
  const visitor = v.visitor || `d-${(await hmac(`visit:${day}:${v.ip}:${v.ua}`)).slice(0, 24)}`
  const step = v.step ? VISIT_STEPS.indexOf(v.step) + 1 : 0
  await db()
    .prepare(
      `INSERT INTO visits(day,visitor,step) VALUES(?,?,?)
       ON CONFLICT(day,visitor) DO UPDATE SET views=visits.views+?, last_at=excluded.last_at, step=GREATEST(visits.step, excluded.step)`,
    )
    .run(day, visitor, step, v.view === false ? 0 : 1)
  return true
}

/** يُحتفظ بآخر سنتين من الزيارات، وسنة من كلمات البحث */
export async function cleanupVisits() {
  await db().prepare('DELETE FROM searches WHERE day < ?').run(await today(new Date(Date.now() - 365 * 864e5)))
  await db().prepare('DELETE FROM visits WHERE day < ?').run(await today(new Date(Date.now() - 730 * 864e5)))
}

export async function visitStats(r: Pick<Range, 'from' | 'to'>) {
  const row = await db()
    .prepare(
      `SELECT COUNT(*) FILTER (WHERE day=?) today,
        COUNT(DISTINCT visitor) FILTER (WHERE day BETWEEN ? AND ?) visitors,
        COALESCE(SUM(views) FILTER (WHERE day BETWEEN ? AND ?),0) views,
        COUNT(DISTINCT visitor) FILTER (WHERE last_at >= datetime('now','-5 minutes')) online,
        COUNT(DISTINCT visitor) total, MIN(day) since FROM visits`,
    )
    .get<{ today: number; visitors: number; views: number; online: number; total: number; since: string | null }>(await today(), r.from, r.to, r.from, r.to)
  return { ...row!, views: Number(row!.views) }
}

/** كم زائراً وصل لكل خطوة. الأيام السابقة لبدء العدّ مستبعدة حتى لا تظهر كأنها خروج */
export async function visitFunnel(r: Pick<Range, 'from' | 'to'>) {
  const row = await db()
    .prepare(
      `SELECT COUNT(*) visitors, COUNT(*) FILTER (WHERE s>=1) product, COUNT(*) FILTER (WHERE s>=2) cart,
        COUNT(*) FILTER (WHERE s>=3) checkout, COUNT(*) FILTER (WHERE s>=4) "order"
       FROM (SELECT visitor, MAX(step) s FROM visits WHERE step IS NOT NULL AND day BETWEEN ? AND ? GROUP BY visitor) t`,
    )
    .get<Record<'visitors' | VisitStep, number>>(r.from, r.to)
  return row!
}

/** يسجل كلمة بحث (بلا صاحبها). ما يشبه رقم جوال أو إيميل لا يُحفظ */
export async function recordSearch(raw: string): Promise<boolean> {
  const term = raw.replace(/\s+/g, ' ').trim().slice(0, 40)
  const key = normalizeArabic(term)
  if (key.length < 2 || term.includes('@') || toLatinDigits(term).replace(/\D/g, '').length >= 7) return false
  const found = await suggest(term)
  await db()
    .prepare(
      `INSERT INTO searches(day,term_key,term,results) VALUES(?,?,?,?)
       ON CONFLICT(day,term_key) DO UPDATE SET hits=searches.hits+1, term=excluded.term, results=excluded.results`,
    )
    .run(await today(), key, term, found.products.length + found.categories.length)
  return true
}

/** الأكثر بحثاً، وما بحثوا عنه ولم يجدوه (حسب آخر مرة بُحثت فيها الكلمة) */
export async function searchStats(r: Pick<Range, 'from' | 'to'>, limit = 6) {
  const rows = await db()
    .prepare(
      `SELECT (ARRAY_AGG(term ORDER BY day DESC))[1] term, SUM(hits) hits, (ARRAY_AGG(results ORDER BY day DESC))[1] results
       FROM searches WHERE day BETWEEN ? AND ? GROUP BY term_key ORDER BY SUM(hits) DESC, MAX(day) DESC LIMIT 300`,
    )
    .all<{ term: string; hits: number; results: number }>(r.from, r.to)
  const list = rows.map((x) => ({ term: x.term, hits: Number(x.hits), found: Number(x.results) > 0 }))
  return { missing: list.filter((x) => !x.found).slice(0, limit), top: list.filter((x) => x.found).slice(0, limit) }
}
