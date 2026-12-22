import { permanentRedirect } from 'next/navigation'

/** صفحات تصنيف أُزيلت: الروابط القديمة تصل إلى المنتجات */
export default function CollectionPage() {
  permanentRedirect('/products')
}
