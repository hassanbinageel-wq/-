import { db, hmac } from './db'
import { getSetting } from './settings'
import { localDay } from './admin/queries'
import type { Range } from './admin/stats'

// عدّاد زيارات داخلي: صف واحد لكل زائر في اليوم، بمعرّف عشوائي لا يرتبط باسمه أو رقمه، ولا يُحفظ عنوان IP.
const BOT = /(?<!cu)bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|monitor|curl|wget|python|axios|node-fetch/i

const today = async (at = new Date()) => localDay((await getSetting('store')).timezone || 'UTC', at)

export async function recordVisit(v: { visitor?: string | null; ip: string; ua: string }): Promise<boolean> {
  if (!v.ua || BOT.test(v.ua)) return false
  const day = await today()
  // متصفح يمنع التخزين: بصمة يومية لا يمكن عكسها
  const visitor = v.visitor || `d-${(await hmac(`visit:${day}:${v.ip}:${v.ua}`)).slice(0, 24)}`
  await db()
    .prepare('INSERT INTO visits(day,visitor) VALUES(?,?) ON CONFLICT(day,visitor) DO UPDATE SET views=visits.views+1, last_at=excluded.last_at')
    .run(day, visitor)
  return true
}

/** يُحتفظ بآخر سنتين فقط */
export async function cleanupVisits() {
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
