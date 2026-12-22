import type { ImageRef } from './types'

export type SetChoice = { variantId: number; sku: string; label: string; optionsText: string; price: number }
export type SetItem = { id: number; slug: string; sku: string; name: string; image: ImageRef | null; price: number; choices: SetChoice[] }
export type SetShelf = { key: string; title: string; items: SetItem[] }
export type SetWrap = { id: number; name: string; description: string | null; price: number; image: string | null }

/** أقسام تجتمع في رف واحد، وأي قسم يضيفه المالك لاحقاً يأخذ رفاً باسمه */
const GROUPS: { key: string; title: string; slugs: string[] }[] = [
  { key: 'perfume', title: 'العطر', slugs: ['women-perfumes', 'men-perfumes'] },
  { key: 'makeup', title: 'المكياج', slugs: ['makeup'] },
  { key: 'care', title: 'العناية', slugs: ['skincare', 'body-hair'] },
]
export function shelfFor(slug: string, name: string): { key: string; title: string } | null {
  if (slug === 'gift-sets') return null // الأطقم الجاهزة ليست جزءاً من طقم جديد
  return GROUPS.find((g) => g.slugs.includes(slug)) || { key: slug, title: name }
}

export type SetPick = { itemId: number; variantId: number | null }
export function pickPrice(item: SetItem, variantId: number | null): number {
  return item.choices.find((c) => c.variantId === variantId)?.price ?? item.price
}
/** الاختيار الافتراضي لمنتج له أحجام: الأقل سعراً (يطابق «يبدأ من» في البطاقة) */
export function defaultPick(item: SetItem): SetPick {
  const c = item.choices.reduce<SetChoice | null>((m, x) => (!m || x.price < m.price ? x : m), null)
  return { itemId: item.id, variantId: c?.variantId ?? null }
}
export function setTotal(shelves: SetShelf[], picks: Record<string, SetPick>, wrapPrice = 0): number {
  return shelves.reduce((sum, s) => {
    const p = picks[s.key]
    const item = p && s.items.find((i) => i.id === p.itemId)
    return item ? sum + pickPrice(item, p.variantId) : sum
  }, wrapPrice)
}
