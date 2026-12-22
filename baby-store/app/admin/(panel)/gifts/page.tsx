import { requirePage } from '@/lib/server/auth'
import { getSetting } from '@/lib/server/settings'
import { GiftsManager } from '@/components/admin/GiftsManager'

export const metadata = { title: 'الهدايا والتخصيص' }

export default async function GiftsPage() {
  await requirePage('owner')
  return <GiftsManager gifts={await getSetting('gifts')} personalization={await getSetting('personalization')} />
}
