import type { OrderStatus } from './constants'

/** أيقونات مراحل الطلب التي يختار منها المالك */
export const STATUS_ICONS = {
  bag: 'كيس تسوق', receipt: 'فاتورة', clock: 'ساعة', hourglass: 'ساعة رملية', check: 'علامة صح', badge: 'ختم مؤكد', thumbs: 'إعجاب', card: 'بطاقة دفع',
  package: 'كرتون', packageCheck: 'كرتون جاهز', packageOpen: 'كرتون مفتوح', gift: 'هدية', sparkles: 'لمعة', flower: 'زهرة',
  truck: 'شاحنة', bike: 'دراجة', plane: 'طائرة', pin: 'موقع', home: 'بيت', handshake: 'تسليم', heart: 'قلب', star: 'نجمة',
} as const
export type StatusIconKey = keyof typeof STATUS_ICONS

export const STATUS_STEPS = ['pending', 'confirmed', 'preparing', 'shipped', 'completed'] as const satisfies readonly OrderStatus[]
export type StatusStep = (typeof STATUS_STEPS)[number]
export type StatusIcons = Record<StatusStep, StatusIconKey>

export const DEFAULT_STATUS_ICONS: StatusIcons = { pending: 'bag', confirmed: 'badge', preparing: 'package', shipped: 'truck', completed: 'home' }
