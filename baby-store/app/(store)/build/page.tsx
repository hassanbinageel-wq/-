import type { Metadata } from 'next'
import Link from 'next/link'
import { setShelves } from '@/lib/server/set-builder'
import { SectionTitle } from '@/components/store/Sections'
import { SetBuilder } from '@/components/store/SetBuilder'
import { Bloom } from '@/components/store/Deco'

export const metadata: Metadata = {
  title: 'نسّق مجموعتك',
  description: 'اختر العطر والمكياج والعناية، وشاهد المجموع مباشرة ثم أضف المجموعة كاملة للسلة.',
  alternates: { canonical: '/build' },
}

export default async function BuildPage() {
  const shelves = await setShelves()
  return (
    <div className="container" style={{ paddingTop: '1.4rem', paddingBottom: '3rem' }}>
      <SectionTitle title="نسّق مجموعتك" subtitle="اختر قطعة من كل رف وشاهد المجموع أولاً بأول" as="h1" />
      {shelves.length ? (
        <SetBuilder shelves={shelves} />
      ) : (
        <div className="card stack center" style={{ justifyItems: 'center', textAlign: 'center', padding: '2.5rem 1.2rem' }}>
          <Bloom size={56} />
          <h2 style={{ fontSize: '1.2rem', margin: 0 }}>نجهّز الرفوف الآن</h2>
          <p className="muted" style={{ margin: 0 }}>ستتمكن من تنسيق مجموعتك فور توفر المنتجات.</p>
          <Link className="btn" href="/">العودة للرئيسية</Link>
        </div>
      )}
    </div>
  )
}
