import { catalogIndex, variantAvailable, variantPrice, getVariants } from './catalog'
import { visibleCategories } from './storefront'
import { activeWraps } from './gift-wraps'
import { getSetting } from './settings'
import { shelfFor, type SetItem, type SetShelf, type SetWrap } from '../shared/set-builder'
import type { ProductOption } from '../shared/types'

const PER_SHELF = 24

/** رفوف «كوّن طقمك»: المنتجات المتوفرة فقط، دون الباقات وما يحتاج نص تخصيص إلزامي */
export async function setShelves(): Promise<SetShelf[]> {
  const idx = await catalogIndex()
  const shelves: SetShelf[] = []
  for (const c of await visibleCategories()) {
    const to = shelfFor(c.slug, c.name)
    if (!to || !c.count) continue
    let shelf = shelves.find((s) => s.key === to.key)
    if (!shelf) shelves.push((shelf = { ...to, items: [] }))
    for (const { row, card, categoryId } of idx.items) {
      if (categoryId !== c.id || !card.available || row.type === 'bundle' || card.personalizationRequired) continue
      if (shelf.items.length >= PER_SHELF) break
      const item: SetItem = { id: row.id, slug: row.slug, sku: row.sku, name: row.name, image: card.images[0] || null, price: card.price, choices: [] }
      if (row.type === 'variable') {
        const options = JSON.parse(row.options || '[]') as ProductOption[]
        for (const v of await getVariants(row.id)) {
          if (variantAvailable(row, v) < 1) continue
          const vals = [v.option1, v.option2, v.option3]
          item.choices.push({
            variantId: v.id,
            sku: v.sku,
            label: vals.filter(Boolean).join(' / '),
            optionsText: options.map((o, k) => (vals[k] ? `${o.name}: ${vals[k]}` : '')).filter(Boolean).join(' — '),
            price: variantPrice(row, v).price,
          })
        }
        if (!item.choices.length) continue
        item.price = Math.min(...item.choices.map((x) => x.price))
      }
      shelf.items.push(item)
    }
  }
  return shelves.filter((s) => s.items.length)
}

export async function setWraps(): Promise<SetWrap[]> {
  const g = await getSetting('gifts')
  return g.giftOrderEnabled && g.giftWrapEnabled ? activeWraps() : []
}
