import { z } from 'zod'
import { publicRoute, json, readJson } from '@/lib/server/api'
import { ipHash, rateLimit } from '@/lib/server/security'
import { recordSearch, recordVisit, VISIT_STEPS } from '@/lib/server/visits'

const schema = z.object({
  id: z.string().regex(/^[a-z0-9-]{16,40}$/).nullable(),
  step: z.enum(VISIT_STEPS).nullish(),
  view: z.boolean().optional(),
  q: z.string().max(80).nullish(),
})

export const POST = publicRoute(async ({ req, ip }) => {
  const { id, step, view, q } = await readJson(req, schema)
  if (!(await rateLimit(`visit:${await ipHash(ip)}`, 300, 600)).ok) return json({ ok: false }, 429)
  const counted = await recordVisit({ visitor: id, ip, ua: req.headers.get('user-agent') || '', step, view })
  if (counted && q) await recordSearch(q)
  return json({ ok: true })
})
