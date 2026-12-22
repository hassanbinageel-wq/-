import { deliverQuietly } from '@/lib/server/shayyek'

// إعادة إرسال ما حان وقته إلى «شيّك». آمنة للاستدعاء العام: لا تكشف بيانات، ولا ترسل إلا ما استحق موعده.
export async function POST() {
  await deliverQuietly()
  return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
}
