'use client'

import { useState } from 'react'
import { api, useAction, PageHead, Field, Switch, NumInput } from './ui'
import type { GiftSettings, PersonalizationSettings } from '@/lib/shared/types'

export function GiftsManager({ gifts, personalization }: { gifts: GiftSettings; personalization: PersonalizationSettings }) {
  const { run, busy } = useAction()
  const [g, setG] = useState(gifts)
  const [p, setP] = useState(personalization)
  return (
    <>
      <PageHead title="الهدايا والتخصيص" subtitle="تحكم في خيارات الهدية في صفحة الطلب وفي تخصيص المنتجات" />
      <div className="a-grid a-grid--2">
        <div className="a-card a-form">
          <h2 style={{ margin: 0 }}>خيارات الهدية</h2>
          <Switch checked={g.giftOrderEnabled} onChange={(v) => setG({ ...g, giftOrderEnabled: v })} label="إظهار خيار «هذا الطلب هدية»" />
          <Switch checked={g.giftMessageEnabled} disabled={!g.giftOrderEnabled} onChange={(v) => setG({ ...g, giftMessageEnabled: v })} label="رسالة إهداء" />
          {g.giftMessageEnabled && (
            <Field label="أقصى عدد أحرف لرسالة الإهداء">
              <NumInput value={g.giftMessageMax} min={20} max={1000} onChange={(v) => setG({ ...g, giftMessageMax: v || 250 })} />
            </Field>
          )}
          <Switch checked={g.recipientEnabled} disabled={!g.giftOrderEnabled} onChange={(v) => setG({ ...g, recipientEnabled: v })} label="بيانات مستلم مختلف (الاسم والرقم والمدينة)" />
          <Switch checked={g.hidePricesEnabled} disabled={!g.giftOrderEnabled} onChange={(v) => setG({ ...g, hidePricesEnabled: v })} label="خيار إخفاء الأسعار من ورقة الهدية" />
          <button type="button" className="a-btn" disabled={busy} onClick={() => run(() => api('PUT', 'settings/gifts', g), 'تم الحفظ')}>
            حفظ
          </button>
        </div>
        <div className="a-card a-form">
          <h2 style={{ margin: 0 }}>التخصيص (مثل كتابة اسم على العلبة)</h2>
          <Switch checked={p.enabled} onChange={(v) => setP({ ...p, enabled: v })} label="تفعيل التخصيص في المتجر" />
          <p className="small muted" style={{ margin: 0 }}>رسوم التخصيص وحد الأحرف والمدة الإضافية تُحدد لكل منتج من صفحة المنتج ← «التخصيص».</p>
          <button type="button" className="a-btn" disabled={busy} onClick={() => run(() => api('PUT', 'settings/personalization', p), 'تم الحفظ')}>
            حفظ
          </button>
        </div>
      </div>
    </>
  )
}
