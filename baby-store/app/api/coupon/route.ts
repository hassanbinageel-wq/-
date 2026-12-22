import { z } from 'zod'
import { publicRoute, json, readJson } from '@/lib/server/api'
import { couponState } from '@/lib/server/pricing'
import { rateLimit } from '@/lib/server/security'
import { ApiError } from '@/lib/server/errors'

// رابط الحملة ‎?coupon=CODE: هل الرمز ساري قبل وضعه في سلة الزائر؟
export const POST = publicRoute(async ({ req, ip }) => {
  if (!(await rateLimit(`coupon:${ip}`, 30, 60)).ok) throw new ApiError(429, 'طلبات كثيرة، حاول بعد قليل')
  const { code } = await readJson(req, z.object({ code: z.string().trim().min(1).max(40) }))
  const { coupon, problem } = await couponState(code)
  return json({ ok: true, valid: !problem, message: problem, minOrder: problem ? null : coupon!.min_order })
})
