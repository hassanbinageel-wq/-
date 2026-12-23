import { requirePage } from '@/lib/server/auth'
import { db } from '@/lib/server/db'
import { getSetting } from '@/lib/server/settings'
import { PageHead } from '@/components/admin/ui'
import { SpendGiftCard } from '@/components/admin/FollowupPanel'

export const metadata = { title: 'هدية المبلغ' }

export default async function SpendGiftPage() {
  await requirePage('owner')
  const products = await db()
    .prepare("SELECT id, name, status, track_stock, stock FROM products WHERE type='simple' AND status<>'archived' ORDER BY name")
    .all<{ id: number; name: string; status: string; track_stock: number; stock: number }>()
  return (
    <>
      <PageHead title="هدية المبلغ" subtitle="هدية مجانية تُضاف للطلب إذا وصلت مشترياته مبلغاً تحدده" />
      <SpendGiftCard initial={await getSetting('spendGift')} products={products.map((p) => ({ id: p.id, name: p.name, draft: p.status !== 'published', stock: p.track_stock ? p.stock : null }))} />
    </>
  )
}
