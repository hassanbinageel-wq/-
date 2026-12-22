import { db } from './db'
import { getMediaMap, imageRef } from './media'
import type { SetWrap } from '../shared/set-builder'

export async function activeWraps(): Promise<SetWrap[]> {
  const rows = await db().prepare('SELECT id, name, description, price, image_id FROM gift_wraps WHERE active=1 ORDER BY sort, id').all<{
    id: number; name: string; description: string | null; price: number; image_id: number | null
  }>()
  const media = await getMediaMap(rows.map((w) => w.image_id))
  return rows.map((w) => ({ id: w.id, name: w.name, description: w.description, price: w.price, image: imageRef(media.get(w.image_id!), w.name, null, 320)?.url || null }))
}
