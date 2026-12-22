import { z } from 'zod'
import { publicRoute, json, readJson } from '@/lib/server/api'
import { ApiError } from '@/lib/server/errors'
import { rateLimit } from '@/lib/server/security'
import { addStockAlert } from '@/lib/server/followup'

const schema = z.object({
  productId: z.number().int().positive(),
  variantId: z.number().int().positive().nullable(),
  phoneCode: z.string().max(6),
  phone: z.string().max(30),
  website: z.string().max(0).optional(),
})

// «أعلمني إذا توفّر»
export const POST = publicRoute(async ({ req, ip }) => {
  if (!(await rateLimit(`stock-alert:${ip}`, 12, 3600)).ok) throw new ApiError(429, 'طلبات كثيرة، حاول لاحقاً')
  return json({ ok: true, ...(await addStockAlert(await readJson(req, schema))) })
})
