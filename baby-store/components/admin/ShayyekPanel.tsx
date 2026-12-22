'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Copy, RefreshCw, Send } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { api, confirmAction, Field, PageHead, useAction, useAdmin } from './ui'
import { formatDateTime } from '@/lib/shared/dates'
import type { DeliveryRow, ProductSync } from '@/lib/server/shayyek'

const EVENTS: Record<DeliveryRow['event'], string> = { 'order.created': 'طلب جديد', 'order.updated': 'تغيّر حالة', 'order.deleted': 'حذف طلب' }

type Props = {
  source: 'env' | 'panel' | null
  rows: DeliveryRow[]
  sync: ProductSync
  products: { slug: string; name: string }[]
  coupons: string[]
  site: string
  url: string
  timezone: string
}

/** رابط يفتح المنتج ورمز الخصم مفعّل، للصقه في حملة شيّك */
function CampaignLink({ products, coupons, site }: Pick<Props, 'products' | 'coupons' | 'site'>) {
  const [slug, setSlug] = useState('')
  const [code, setCode] = useState(coupons[0] || '')
  const { toast } = useAdmin()
  const link = `${site}${slug ? `/product/${encodeURIComponent(slug)}` : '/'}${code ? `?coupon=${encodeURIComponent(code)}` : ''}`
  return (
    <div className="a-card a-form" style={{ marginTop: '1rem' }}>
      <h2 style={{ margin: 0 }}>رابط حملة بخصم تلقائي</h2>
      <p className="small muted" style={{ margin: 0 }}>
        يفتح الصفحة ورمز الخصم مفعّل في السلة. الصقه في حملة شيّك، واكتب الرمز نفسه في خانة كود الخصم هناك لتُحسب المبيعات للحملة.
      </p>
      <div className="a-grid a-grid--2">
        <Field label="الصفحة">
          <select className="a-select" value={slug} onChange={(e) => setSlug(e.target.value)}>
            <option value="">الصفحة الرئيسية</option>
            {products.map((p) => (
              <option key={p.slug} value={p.slug}>{p.name}</option>
            ))}
          </select>
        </Field>
        <Field label="رمز الخصم">
          <select className="a-select" value={code} onChange={(e) => setCode(e.target.value)}>
            {coupons.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
            <option value="">بدون رمز</option>
          </select>
        </Field>
      </div>
      <div className="a-row">
        <input className="a-input a-grow" dir="ltr" readOnly aria-label="رابط الحملة" value={link} onFocus={(e) => e.target.select()} style={{ minWidth: 0 }} />
        <button
          type="button"
          className="a-btn a-btn--soft"
          onClick={() => navigator.clipboard.writeText(link).then(() => toast('نُسخ الرابط'), () => toast('تعذر النسخ، حدّد الرابط وانسخه', 'error'))}
        >
          <Copy size={16} /> نسخ
        </button>
      </div>
      {!coupons.length && (
        <p className="small muted" style={{ margin: 0 }}>
          لا يوجد رمز خصم فعّال. <Link className="rowlink" href="/admin/coupons">أضف رمزاً</Link>
        </p>
      )}
    </div>
  )
}

export function ShayyekPanel({ source, rows, sync, products, coupons, site, url, timezone }: Props) {
  const [key, setKey] = useState('')
  const [test, setTest] = useState<{ ok: boolean; status: number | null; result: string } | null>(null)
  const { run, busy } = useAction()
  const { toast } = useAdmin()
  const router = useRouter()
  return (
    <>
      <PageHead title="ربط شيّك" subtitle="تُرسل الطلبات والمنتجات إلى منصة شيّك تلقائياً عند كل تغيير" />
      <div className="a-card a-form">
        <div className="a-row">
          <h2 style={{ margin: 0 }}>مفتاح الربط</h2>
          <span className={`a-badge ${source ? 'a-badge--ok' : 'a-badge--warn'}`}>{source ? 'محفوظ' : 'غير مضاف'}</span>
        </div>
        {source === 'env' ? (
          <p style={{ margin: 0 }}>
            المفتاح مضبوط في متغيرات البيئة على الاستضافة باسم <bdi>SHAYYEK_API_KEY</bdi>، ويُغيَّر من هناك.
          </p>
        ) : (
          <form
            className="a-form"
            onSubmit={(e) => {
              e.preventDefault()
              run(() => api('PUT', 'shayyek/key', { key }).then(() => { setKey(''); setTest(null) }), 'تم حفظ المفتاح')
            }}
          >
            <Field label={source ? 'مفتاح جديد' : 'المفتاح'} hint="انسخه من حسابك في شيّك. يُحفظ مشفّراً في الخادم ولا يُعرض هنا مرة أخرى">
              <input className="a-input" dir="ltr" type="password" autoComplete="off" spellCheck={false} style={{ maxWidth: 520 }} value={key} onChange={(e) => setKey(e.target.value)} />
            </Field>
            <div className="a-row">
              <button type="submit" className="a-btn" disabled={busy || !key.trim()}>
                حفظ المفتاح
              </button>
              {source && (
                <button
                  type="button"
                  className="a-btn a-btn--ghost a-btn--del"
                  disabled={busy}
                  onClick={() => confirmAction('إيقاف الربط وحذف المفتاح؟ الأحداث التي تنتظر الإرسال لن تُرسل.') && run(() => api('DELETE', 'shayyek/key').then(() => setTest(null)), 'أُوقف الربط')}
                >
                  إيقاف الربط
                </button>
              )}
            </div>
          </form>
        )}
        <div className="a-row">
          <button
            type="button"
            className="a-btn a-btn--soft"
            disabled={busy || !source}
            onClick={() =>
              run(async () => {
                const r = await api<{ ok: true; sent: NonNullable<typeof test> }>('POST', 'shayyek/test')
                setTest(r.sent)
                toast(r.sent.ok ? 'وصل الاختبار إلى شيّك' : 'لم ينجح الاختبار', r.sent.ok ? 'ok' : 'error')
              })
            }
          >
            <Send size={16} /> اختبار الربط
          </button>
          <span className="small muted a-grow">يرسل طلباً تجريبياً برقم TEST وبمبلغ 1 ر.س</span>
        </div>
        {test && (
          <div className={`a-notice ${test.ok ? 'a-notice--ok' : 'a-notice--danger'}`} role="status">
            <span style={{ overflowWrap: 'anywhere' }}>
              {test.ok ? 'الربط يعمل.' : test.status === 401 || test.status === 403 ? 'رفض شيّك المفتاح. تأكد أنك نسخته كاملاً.' : 'لم يقبل شيّك الاختبار.'}{' '}
              {test.status ? <>الرد <bdi>{test.status}</bdi></> : null} {!test.ok && <bdi>{test.result}</bdi>}
            </span>
          </div>
        )}
        <p className="small muted" style={{ margin: 0 }}>
          العنوان: <bdi>{url}</bdi>. لا يُرسل اسم العميل ولا جواله ولا عنوانه.
        </p>
      </div>

      {source && (
        <div className="a-card a-form" style={{ marginTop: '1rem' }}>
          <div className="a-row">
            <h2 style={{ margin: 0 }}>المنتجات في شيّك</h2>
            <span className={`a-badge ${sync.problem ? 'a-badge--warn' : 'a-badge--ok'}`}>
              {sync.synced} من {products.length}
            </span>
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            الاسم والصورة والسعر والرابط والكمية. تختار المنتج في الحملة من شيّك مباشرة، وينبّهك إذا نفد.
          </p>
          {sync.pending > 0 && (
            <div className={`a-notice ${sync.problem ? 'a-notice--warn' : ''}`}>
              <span style={{ overflowWrap: 'anywhere' }}>
                بانتظار الإرسال: {sync.pending}.{' '}
                {sync.problem && <>آخر رد: {sync.problem.http_status && <bdi>{sync.problem.http_status}</bdi>} <bdi>{sync.problem.result}</bdi></>}
              </span>
            </div>
          )}
          <div className="a-row">
            <button type="button" className="a-btn a-btn--ghost" disabled={busy} onClick={() => run(() => api('POST', 'shayyek/products'), 'بدأ إرسال المنتجات')}>
              <RefreshCw size={16} /> إعادة إرسال الكل
            </button>
            <span className="small muted a-grow">للاستخدام عند الحاجة فقط، فالتغييرات تُرسل وحدها</span>
          </div>
        </div>
      )}
      <CampaignLink products={products} coupons={coupons} site={site} />

      <div className="a-row a-row--between" style={{ margin: '1.2rem 0 0.6rem' }}>
        <h2 style={{ margin: 0 }}>آخر 20 إرسال للطلبات</h2>
        <button type="button" className="a-btn a-btn--ghost a-btn--sm" onClick={() => router.refresh()}>
          <RefreshCw size={14} /> تحديث
        </button>
      </div>
      {rows.length ? (
        <div className="a-table-wrap">
          <table className="a-table a-table--cards">
            <thead>
              <tr>
                <th>الوقت</th>
                <th>نوع الحدث</th>
                <th>رقم الطلب</th>
                <th>نتيجة الرد</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td data-label="الوقت" className="small">{formatDateTime(r.last_attempt_at || r.created_at, timezone)}</td>
                  <td data-label="نوع الحدث">{r.order_number === 'TEST' ? 'اختبار الربط' : EVENTS[r.event]}</td>
                  <td data-label="رقم الطلب">
                    {r.order_id && r.event !== 'order.deleted' ? (
                      <Link className="rowlink" href={`/admin/orders/${r.order_id}`}>
                        <bdi>{r.order_number}</bdi>
                      </Link>
                    ) : (
                      <bdi>{r.order_number}</bdi>
                    )}
                  </td>
                  <td data-label="نتيجة الرد">
                    <span className={`a-badge ${r.status === 'sent' ? 'a-badge--ok' : r.status === 'failed' ? 'a-badge--danger' : 'a-badge--warn'}`}>
                      {r.status === 'sent' ? 'وصل' : r.status === 'failed' ? 'لم يصل' : r.attempts ? 'سيُعاد' : 'بانتظار الإرسال'}
                      {r.http_status ? <bdi>{r.http_status}</bdi> : null}
                    </span>
                    {r.status !== 'sent' && r.result && <div className="small muted" style={{ overflowWrap: 'anywhere' }}><bdi>{r.result}</bdi></div>}
                    {r.status === 'pending' && r.attempts > 0 && (
                      <div className="small muted">
                        المحاولات: {r.attempts} — التالية {formatDateTime(r.next_attempt_at, timezone)}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="a-card a-empty">{source ? 'لا توجد إرسالات بعد. جرّب «اختبار الربط»' : 'أضف المفتاح ليبدأ الإرسال. الطلبات السابقة لا تُرسل'}</div>
      )}
    </>
  )
}
