import Link from 'next/link'
import { Bloom } from '@/components/store/Deco'

export default function NotFound() {
  return (
    <main style={{ minHeight: '70vh', display: 'grid', placeItems: 'center', padding: '2rem', textAlign: 'center' }}>
      {/* React يرفع وسم العنوان إلى رأس الصفحة */}
      <title>الصفحة غير موجودة</title>
      <div>
        <Bloom size={72} strokeWidth={3} style={{ margin: '0 auto 1rem', color: 'var(--c-accent)' }} />
        <h1 style={{ fontSize: '1.6rem' }}>الصفحة غير موجودة</h1>
        <p className="muted">ربما نُقلت الصفحة أو لم تعد متاحة.</p>
        <Link href="/" className="btn">
          العودة للرئيسية
        </Link>
      </div>
    </main>
  )
}
