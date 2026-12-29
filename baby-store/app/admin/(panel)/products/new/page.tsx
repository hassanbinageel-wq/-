import { requirePage } from '@/lib/server/auth'
import { editorRefs } from '@/lib/server/admin/editor-refs'
import { ProductEditor } from '@/components/admin/ProductEditor'
import type { ProductInput } from '@/lib/server/products'

export const metadata = { title: 'منتج جديد' }

export default async function NewProduct({ searchParams }: { searchParams: Promise<{ type?: string; name?: string }> }) {
  await requirePage('products')
  const { type: t, name } = await searchParams
  const type: ProductInput['type'] = t === 'bundle' ? 'bundle' : t === 'variable' ? 'variable' : 'simple'
  const initial: ProductInput = {
    type, name: (name || '').slice(0, 80), status: 'draft', price: 0, trackStock: type !== 'bundle', stock: 0, manualAvailability: 'in_stock',
    options: type === 'variable' ? [{ name: 'الحجم', kind: 'size', values: [] }] : [], variants: [], images: [], setContents: [],
    relatedIds: [], complementaryIds: [], bundleItems: [], giftWrapEligible: true, personalization: null, salePrice: null,
  }
  return <ProductEditor initial={initial} refs={await editorRefs(null)} isNew />
}
