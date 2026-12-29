import Link from 'next/link'
import { popularCards } from '@/lib/server/catalog'
import { visibleCategories } from '@/lib/server/storefront'
import { ProductSection } from '@/components/store/Sections'

export default async function NotFound() {
  const cats = await visibleCategories()
  return (
    <>
      <title>الصفحة غير موجودة</title>
      <div className="container lost">
        <h1>ما لقينا هذه الصفحة</h1>
        <p className="muted">يمكن انتقلت، أو المنتج ما عاد موجود. ابحث عنه هنا:</p>
        <form action="/products" method="get" role="search" className="input-group">
          <input className="input" type="search" name="q" required aria-label="البحث في المتجر" placeholder="اسم المنتج أو رقمه" enterKeyHint="search" />
          <button type="submit" className="btn">
            بحث
          </button>
        </form>
        <div className="suggest__chips">
          {cats.map((c) => (
            <Link key={c.slug} className="chip" href={`/category/${encodeURIComponent(c.slug)}`}>
              {c.name}
            </Link>
          ))}
        </div>
      </div>
      <ProductSection title="الأكثر طلباً" items={await popularCards(8)} more="/products" moreLabel="كل المنتجات" />
    </>
  )
}
