import { z } from 'zod'
import { publicRoute, json, readJson } from '@/lib/server/api'
import { ApiError } from '@/lib/server/errors'
import { addReview } from '@/lib/server/reviews'
import { ipHash, rateLimit } from '@/lib/server/security'

const schema = z.object({ productId: z.number().int().positive(), rating: z.number().int().min(1).max(5), body: z.string().max(500).default('') })

export const POST = publicRoute<{ token: string }>(async ({ req, params, ip }) => {
  if (!(await rateLimit(`review:${await ipHash(ip)}`, 30, 600)).ok) throw new ApiError(429, 'حاول بعد قليل')
  await addReview(params.token, await readJson(req, schema))
  return json({ ok: true })
})
