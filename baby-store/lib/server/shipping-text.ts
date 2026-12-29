import { db } from './db'

/** مدة التوصيل من مناطق التوصيل المفعلة: أقل عدد أيام وأكثره */
export async function deliveryPromise(): Promise<string> {
  const rows = await db().prepare('SELECT eta_text t FROM shipping_zones WHERE active=1').all<{ t: string | null }>()
  const days = rows.flatMap(({ t }) => (t && /يوم|أيام/.test(t) ? (t.match(/\d+/g) || []).map(Number) : []))
  if (!days.length) return 'نوصل لمدينتك'
  const [min, max] = [Math.min(...days), Math.max(...days)]
  return `التوصيل ${min === max ? '' : `${min} إلى `}${max} ${max > 10 ? 'يوماً' : 'أيام'}`
}
