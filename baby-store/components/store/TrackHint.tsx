import Link from 'next/link'
import { Check, Lock, PackageSearch, Truck } from 'lucide-react'

/**
 * بعد حفظ الطلب: ثلاث خطوات مرسومة توضح للعميل كيف يتتبع طلبه لاحقاً.
 * يبقى مقفلاً حتى يضغط زر إرسال السند عبر واتساب، ليدفع أولاً ثم يتتبع.
 * الجوال والتابلت: زر «طلبي» في الشريط السفلي. الكمبيوتر: رابط التتبع في القائمة العلوية (إن كان فيها).
 */
export function TrackHint({ number, menuLabel, state }: { number: string; menuLabel: string | null; state: 'locked' | 'sent' | 'plain' }) {
  const locked = state === 'locked'
  return (
    <section className={`card thint no-print ${locked ? 'is-locked' : ''}`} aria-labelledby="thint-t">
      <h2 id="thint-t">كيف تتابع طلبك؟</h2>
      {state !== 'plain' && (
        <p className={`thint__note ${locked ? '' : 'is-ok'}`} role="status">
          {locked ? <Lock size={19} /> : <Check size={19} />}
          <span>{locked ? 'يفتح لك بعد ما ترسل السند عبر واتساب' : 'أرسلت السند؟ الحين تابع طلبك'}</span>
        </p>
      )}
      <ol className="thint__steps">
        <li>
          <span className="thint__pic" aria-hidden="true">
            <em>1</em>
            <PackageSearch size={34} strokeWidth={1.6} />
          </span>
          <span className="thint__m">افتح «طلبي» أسفل الشاشة</span>
          <span className="thint__d">
            افتح «{menuLabel || 'تتبع طلبك'}» {menuLabel ? 'أعلى الموقع' : 'أسفل الموقع'}
          </span>
        </li>
        <li>
          <span className="thint__pic" aria-hidden="true">
            <em>2</em>
            <span className="thint__inputs">
              <i>
                <bdi>{number}</bdi>
              </i>
              <i>رقم واتسابك</i>
            </span>
          </span>
          <span>اكتب رقم الطلب ورقمك</span>
        </li>
        <li>
          <span className="thint__pic" aria-hidden="true">
            <em>3</em>
            <Truck size={36} strokeWidth={1.6} />
          </span>
          <span>وتشوف وين وصل</span>
        </li>
      </ol>
      {!locked && (
        <Link className="btn" href={`/track?number=${encodeURIComponent(number)}`}>
          تتبع طلبك
        </Link>
      )}
    </section>
  )
}
