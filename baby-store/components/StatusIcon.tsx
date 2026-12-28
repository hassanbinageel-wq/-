import {
  BadgeCheck, Bike, Check, Clock, CreditCard, FlowerIcon, Gift, Handshake, Heart, Hourglass, House, MapPin, Package, PackageCheck, PackageOpen, Plane, ReceiptText, ShoppingBag, Sparkles, Star, ThumbsUp, Truck,
  type LucideIcon,
} from 'lucide-react'
import type { StatusIconKey } from '@/lib/shared/status-icons'

const ICONS: Record<StatusIconKey, LucideIcon> = {
  bag: ShoppingBag, receipt: ReceiptText, clock: Clock, hourglass: Hourglass, check: Check, badge: BadgeCheck, thumbs: ThumbsUp, card: CreditCard,
  package: Package, packageCheck: PackageCheck, packageOpen: PackageOpen, gift: Gift, sparkles: Sparkles, flower: FlowerIcon,
  truck: Truck, bike: Bike, plane: Plane, pin: MapPin, home: House, handshake: Handshake, heart: Heart, star: Star,
}

export function StatusIcon({ name, size = 18 }: { name: StatusIconKey; size?: number }) {
  const I = ICONS[name] || Check
  return <I size={size} aria-hidden="true" />
}
