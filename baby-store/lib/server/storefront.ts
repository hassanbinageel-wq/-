import { cache } from 'react'
import { cookies, draftMode, headers } from 'next/headers'
import { db } from './db'
import { getDraftAppearance, getPublishedAppearance } from './appearance'
import { getSetting, siteUrl, storeWhatsapp } from './settings'
import { currentUser, can } from './auth'
import { imageRefById } from './media'
import { releaseExpiredReservations } from './inventory'
import { isDark, isScheduledActive, paletteOf } from '../shared/theme'
import type { Appearance, ImageRef } from '../shared/types'
import type { StoreConfig } from '@/components/store/StoreProvider'
import { storeCurrencies, pickCurrency, CURRENCY_COOKIE } from './currency'
import { currentAccount } from './customer-auth'

export type StoreContext = {
  a: Appearance
  preview: boolean
  isAdmin: boolean
  origin: string
  config: StoreConfig
}

/** سياق الواجهة لكل طلب: المظهر المنشور (أو المسودة للمعاينة) وإعدادات العرض */
export const getStoreContext = cache(async (): Promise<StoreContext> => {
  const dm = await draftMode()
  const user = await currentUser()
  const isAdmin = !!user
  const preview = dm.isEnabled && can(user, 'owner')
  const a = preview ? (await getDraftAppearance()).data : await getPublishedAppearance()
  const h = await headers()
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000'
  const proto = h.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https')
  const origin = siteUrl(`${proto}://${host}`)
  const store = await getSetting('store')
  const shipping = await getSetting('shipping')
  const jar = await cookies()
  const account = await currentAccount()
  const welcome = await getSetting('welcome')
  return {
    a,
    preview,
    isAdmin,
    origin,
    config: {
      storeName: a.brand.name,
      currency: pickCurrency(store, jar.get(CURRENCY_COOKIE)?.value),
      currencies: storeCurrencies(store).map((c) => ({ id: c.id!, code: c.code, label: c.label || c.code, symbol: c.symbol })),
      account: account ? { name: account.name } : null,
      labels: a.labels,
      whatsapp: await storeWhatsapp(),
      productCard: a.productCard,
      decorations: a.theme.decorations,
      siteUrl: origin,
      freeShipping: { enabled: shipping.freeShippingEnabled, threshold: shipping.freeShippingThreshold },
      spendGift: (await getSetting('spendGift')).enabled,
      welcome: !account && !preview && welcome.enabled ? welcome.amount : null,
      stockAlerts: (await getSetting('followup')).alertsEnabled,
      defaultPhoneCode: store.defaultPhoneCode,
    },
  }
})

export async function visibleCategories() {
  return await db()
      .prepare(
        `SELECT c.id, c.name, c.slug, c.description, c.image_id,
        (SELECT COUNT(*) FROM products p WHERE p.category_id=c.id AND p.status='published') AS count
       FROM categories c WHERE c.visible=1 ORDER BY c.sort, c.id`,
      )
      .all() as { id: number; name: string; slug: string; description: string | null; image_id: number | null; count: number }[]
}

/** يميّز روابط الأقسام المخفية حتى لا تبقى في القائمة والفوتر والرئيسية وتقود لصفحة غير موجودة */
export async function linkFilter() {
  const hidden = await db().prepare('SELECT slug FROM categories WHERE visible=0').all<{ slug: string }>()
  const off = new Set(hidden.flatMap((c) => [`/category/${c.slug}`, ...(c.slug === 'gift-sets' ? ['/products?type=bundle'] : [])]))
  return (href: string) => !off.has(decodeURI(href))
}

export function announcementFor(a: Appearance) {
  const an = a.announcement
  if (!an.enabled || !an.items.length || !isScheduledActive(an.startsAt, an.endsAt)) return null
  return { items: an.items.filter((i) => i.label), bg: an.bg, fg: an.fg }
}

/** الشعار المرفوع من لوحة التحكم، وإلا شعار زهر المناسب للون الخلفية */
export async function logoUrls(a: Appearance): Promise<{ light: string; dark: string }> {
  const own = (await imageRefById(a.brand.logoId, a.brand.name, 640))?.url
  const of = (side: 'light' | 'dark') => own || (isDark(paletteOf(a.theme, side).bg) ? '/brand/zuhr-logo.svg' : '/brand/zuhr-logo-dark.svg')
  const { mode } = a.theme
  return { light: of(mode === 'dark' ? 'dark' : 'light'), dark: of(mode === 'light' ? 'light' : 'dark') }
}

/** مهمة دورية خفيفة عند الطلبات: تحرير الحجوزات المنتهية (مرة كل دقيقة على الأكثر) */
const g = globalThis as unknown as { __lastSweep?: number }
export async function sweep() {
  const now = Date.now()
  if (g.__lastSweep && now - g.__lastSweep < 60_000) return
  g.__lastSweep = now
  try {
    await releaseExpiredReservations()
  } catch (e) {
    console.error('[sweep]', e)
  }
}

const ART_SLUGS = new Set(['women-perfumes', 'men-perfumes', 'makeup', 'skincare', 'body-hair', 'gift-sets'])
const artRef = (name: string, widths: [number, number], ratio: number): ImageRef => ({
  id: 0, url: `/brand/photo/${name}-${widths[1]}.webp`, srcset: widths.map((w) => `/brand/photo/${name}-${w}.webp ${w}w`).join(', '),
  w: widths[1], h: Math.round(widths[1] * ratio), alt: '', optionValue: null,
})
/** صور الهوية الافتراضية للأقسام الأساسية والواجهة، تظهر حتى يرفع المالك صوره */
export const categoryArt = (slug: string) => (ART_SLUGS.has(slug) ? artRef(slug, [320, 640], 1.22) : null)
export const heroArt = (index: number) => artRef(index % 2 ? 'hero-2' : 'hero-1', [640, 1100], 1.25)
