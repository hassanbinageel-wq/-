import pg from 'pg'
import { pgConfig } from '../../lib/server/pg-config'

// كل 5 دقائق (الإرسال الأول فوري، وهذه للإعادة عند التعثر): استعلام صغير واحد، ولا يُستدعى الموقع إلا إن وُجد إرسال إلى «شيّك» حان موعد إعادته (توفيراً لاستهلاك الاستضافة).
let pool: pg.Pool | null = null

async function anyDue(): Promise<boolean> {
  const url = process.env.DATABASE_URL
  if (!url) return false
  try {
    if (!pool) {
      pool = new pg.Pool({ ...pgConfig(url), max: 1, idleTimeoutMillis: 90_000, connectionTimeoutMillis: 10_000 })
      pool.on('error', () => {})
    }
    const r = await pool.query("SELECT 1 FROM store.webhook_deliveries WHERE status='pending' AND next_attempt_at <= to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS') LIMIT 1")
    return r.rows.length > 0
  } catch (e) {
    console.error('[shayyek]', (e as Error).message)
    pool = null
    return true // تعذر الفحص: ليتولَّ الموقع الأمر باتصاله
  }
}

export default async () => {
  const base = process.env.URL || process.env.DEPLOY_PRIME_URL
  if (!base || !(await anyDue())) return
  try {
    const res = await fetch(`${base}/api/cron/shayyek`, { method: 'POST' })
    console.log('[shayyek]', res.status)
  } catch (e) {
    console.error('[shayyek]', (e as Error).message)
  }
}

export const config = { schedule: '*/5 * * * *' }
