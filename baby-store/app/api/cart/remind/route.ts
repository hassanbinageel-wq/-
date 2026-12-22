import { z } from 'zod'
import { publicRoute, json, readJson } from '@/lib/server/api'
import { ApiError } from '@/lib/server/errors'
import { rateLimit } from '@/lib/server/security'
import { lineSchema } from '@/lib/server/schemas'
import { dropCart, saveCart } from '@/lib/server/followup'

const ref = z.string().regex(/^[a-f0-9]{32}$/)
const schema = z.union([
  z.object({ ref, remove: z.literal(true) }),
  z.object({
    ref,
    phoneCode: z.string().max(6),
    phone: z.string().max(30),
    name: z.string().max(120),
    lines: z.array(lineSchema).min(1).max(50),
    couponCode: z.string().max(40).nullable(),
  }),
])

// يحفظ السلة لمن اختار «ذكّروني»، ويحذفها إن ألغى اختياره
export const POST = publicRoute(async ({ req, ip }) => {
  if (!(await rateLimit(`remind:${ip}`, 60, 600)).ok) throw new ApiError(429, 'طلبات كثيرة، حاول بعد قليل')
  const b = await readJson(req, schema)
  if ('remove' in b) await dropCart(b.ref)
  else await saveCart({ ...b, coupon: b.couponCode, lines: b.lines.map((l) => ({ ...l, variantId: l.variantId ?? null, personalization: l.personalization ?? null })) })
  return json({ ok: true })
})
