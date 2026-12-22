import { requirePage } from '@/lib/server/auth'
import { keySource, recentDeliveries, SHAYYEK_URL } from '@/lib/server/shayyek'
import { getSetting } from '@/lib/server/settings'
import { ShayyekPanel } from '@/components/admin/ShayyekPanel'

export const metadata = { title: 'ربط شيّك' }

export default async function ShayyekPage() {
  await requirePage('owner')
  return <ShayyekPanel source={await keySource()} rows={await recentDeliveries()} url={SHAYYEK_URL} timezone={(await getSetting('store')).timezone} />
}
