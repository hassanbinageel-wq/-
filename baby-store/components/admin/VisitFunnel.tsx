import type { visitFunnel } from '@/lib/server/visits'

const TIPS = [
  'أغلبهم يخرج قبل ما يفتح أي منتج: راجع البانر وترتيب المنتجات في الرئيسية.',
  'أغلبهم يخرج من صفحة المنتج قبل الإضافة: راجع الصور والسعر والوصف.',
  'أغلبهم يترك السلة قبل إتمام الطلب: راجع سعر التوصيل، وراسلهم من «السلات».',
  'أغلبهم يبدأ الطلب وما يكمله: راجع وسائل التحويل، وراسلهم من «السلات».',
]

/** رحلة الزائر: كم وصل لكل خطوة، وأين يخرج أكثرهم */
export function VisitFunnel({ data, label }: { data: Awaited<ReturnType<typeof visitFunnel>>; label: string }) {
  const steps = [
    ['زاروا المتجر', data.visitors],
    ['فتحوا صفحة منتج', data.product],
    ['أضافوا للسلة', data.cart],
    ['بدأوا إتمام الطلب', data.checkout],
    ['أكدوا الطلب', data.order],
  ] as const
  const left = steps.map(([, n], i) => (i ? steps[i - 1][1] - n : 0))
  const worst = Math.max(...left) > 0 ? left.indexOf(Math.max(...left)) : -1
  return (
    <div className="a-card a-funnel">
      <h2>رحلة الزائر حتى الطلب</h2>
      <p className="small muted">{label}</p>
      {data.visitors ? (
        <>
          <ol>
            {steps.map(([name, n], i) => (
              <li key={name}>
                <span>{name}</span>
                <span className="a-funnel__bar">
                  <i style={{ width: `${(n / data.visitors) * 86}%` }} />
                  <b className="num">{n}</b>
                </span>
                <span className={`small ${i === worst ? 'is-worst' : 'muted'}`}>{left[i] > 0 && <>خرج <span className="num">{left[i]}</span>{i === worst && '، أكبر تسرّب'}</>}</span>
              </li>
            ))}
          </ol>
          {worst > 0 && data.visitors >= 20 && <p className="a-funnel__tip">{TIPS[worst - 1]}</p>}
        </>
      ) : (
        <p className="muted small" style={{ margin: 0 }}>يبدأ العد مع أول زائر من الآن.</p>
      )}
    </div>
  )
}
