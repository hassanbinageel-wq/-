'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Gift, Heart, Home, LayoutGrid, PackageSearch } from 'lucide-react'
import { useStore } from './StoreProvider'

/** صفحات لها شريط شراء ثابت أسفل الشاشة، أو تحتاج تركيز العميل على إتمام الطلب */
const HIDDEN = /^\/(product|build|cart|checkout|order)(\/|$)/

const ITEMS = [
  { href: '/', label: 'الرئيسية', icon: Home, match: /^\/$/ },
  { href: '/products', label: 'المنتجات', icon: LayoutGrid, match: /^\/(products|category|collection)(\/|$)/ },
  { href: '/build', label: 'كوّن طقمك', icon: Gift, match: /^\/build/ },
  { href: '/favorites', label: 'المفضلة', icon: Heart, match: /^\/favorites/ },
  { href: '/track', label: 'طلبي', icon: PackageSearch, match: /^\/track/ },
]

/** شريط التنقل السفلي على الجوال والتابلت */
export function MobileNav() {
  const pathname = usePathname()
  const { favorites, hydrated } = useStore()
  if (HIDDEN.test(pathname)) return null
  return (
    <nav className="mnav no-print" aria-label="تنقل سريع">
      {ITEMS.map(({ href, label, icon: Icon, match }) => (
        <Link key={href} href={href} aria-current={match.test(pathname) ? 'page' : undefined}>
          <span className="mnav__icon">
            <Icon size={22} strokeWidth={1.8} />
            {href === '/favorites' && hydrated && favorites.length > 0 && <span className="count">{favorites.length}</span>}
          </span>
          {label}
        </Link>
      ))}
    </nav>
  )
}
