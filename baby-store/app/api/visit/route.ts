import { z } from 'zod'
import { publicRoute, json, readJson } from '@/lib/server/api'
import { ipHash, rateLimit } from '@/lib/server/security'
import { recordVisit } from '@/lib/server/visits'

export const POST = publicRoute(async ({ req, ip }) => {
  const { id } = await readJson(req, z.object({ id: z.string().regex(/^[a-z0-9-]{16,40}$/).nullable() }))
  if (!(await rateLimit(`visit:${await ipHash(ip)}`, 300, 600)).ok) return json({ ok: false }, 429)
  await recordVisit({ visitor: id, ip, ua: req.headers.get('user-agent') || '' })
  return json({ ok: true })
})
