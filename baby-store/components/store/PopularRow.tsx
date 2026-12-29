'use client'

import { usePopular } from './SearchDiscover'
import { ProductSection } from './Sections'

/** منتجات مقترحة حيث لا يوجد ما يُعرض (سلة فارغة) */
export function PopularRow() {
  return <ProductSection title="الأكثر طلباً" items={usePopular()} />
}
