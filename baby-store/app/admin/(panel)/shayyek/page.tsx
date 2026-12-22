import { requirePage } from '@/lib/server/auth'
import { db } from '@/lib/server/db'
import { keySource, productSync, recentDeliveries, SHAYYEK_URL } from '@/lib/server/shayyek'
import { getSetting, siteUrl } from '@/lib/server/settings'
import { ShayyekPanel } from '@/components/admin/ShayyekPanel'

export const metadata = { title: 'ربط شيّك' }

export default async function ShayyekPage() {
  await requirePage('owner')
  const products = await db().prepare("SELECT slug, name FROM products WHERE status='published' ORDER BY name").all<{ slug: string; name: string }>()
  const coupons = await db()
    .prepare("SELECT code FROM coupons WHERE active=1 AND (ends_at IS NULL OR ends_at > datetime('now')) ORDER BY id DESC")
    .all<{ code: string }>()
  return (
    <ShayyekPanel
      source={await keySource()}
      rows={await recentDeliveries()}
      sync={await productSync()}
      products={products}
      coupons={coupons.map((c) => c.code)}
      site={siteUrl()}
      url={SHAYYEK_URL}
      timezone={(await getSetting('store')).timezone}
    />
  )
}
