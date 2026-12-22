import { publicRoute, json } from '@/lib/server/api'
import { ApiError } from '@/lib/server/errors'
import { rateLimit } from '@/lib/server/security'
import { restoreCart } from '@/lib/server/followup'

// رابط استعادة السلة: يعيد المنتجات فقط، بلا اسم أو رقم
export const GET = publicRoute<{ token: string }>(async ({ params, ip }) => {
  if (!(await rateLimit(`restore:${ip}`, 30, 600)).ok) throw new ApiError(429, 'طلبات كثيرة، حاول بعد قليل')
  const cart = /^[\w-]{16,64}$/.test(params.token) ? await restoreCart(params.token) : null
  if (!cart) throw new ApiError(404, 'انتهت صلاحية رابط السلة')
  return json({ ok: true, ...cart })
})
