'use client'

import { useState } from 'react'
import { StatusIcon } from '@/components/StatusIcon'
import { ORDER_STATUS_LABELS } from '@/lib/shared/constants'
import { DEFAULT_STATUS_ICONS, STATUS_ICONS, STATUS_STEPS, type StatusIconKey, type StatusIcons, type StatusStep } from '@/lib/shared/status-icons'
import { api, useAction } from './ui'

const NAME = { ...ORDER_STATUS_LABELS, pending: 'استلام الطلب' }

/** اختيار أيقونة كل مرحلة كما يراها العميل في متابعة طلبه */
export function StatusIconsCard({ initial }: { initial: StatusIcons }) {
  const [v, setV] = useState(initial)
  const [step, setStep] = useState<StatusStep>('pending')
  const { run, busy } = useAction()
  return (
    <div className="a-card a-form">
      <h2 style={{ margin: 0 }}>أيقونات مراحل الطلب</h2>
      <p className="small muted" style={{ margin: 0 }}>اضغط على المرحلة ثم اختر أيقونتها. هكذا يراها العميل في صفحة متابعة طلبه.</p>
      <div className="si-steps" role="tablist" aria-label="المرحلة">
        {STATUS_STEPS.map((s) => (
          <button key={s} type="button" role="tab" aria-selected={s === step} onClick={() => setStep(s)}>
            <i><StatusIcon name={v[s]} /></i>
            {NAME[s]}
          </button>
        ))}
      </div>
      <div className="si-grid" role="radiogroup" aria-label={`أيقونة ${NAME[step]}`}>
        {(Object.keys(STATUS_ICONS) as StatusIconKey[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={v[step] === k} aria-label={STATUS_ICONS[k]} title={STATUS_ICONS[k]} onClick={() => setV({ ...v, [step]: k })}>
            <StatusIcon name={k} size={22} />
          </button>
        ))}
      </div>
      <div className="a-row">
        <button type="button" className="a-btn" disabled={busy} onClick={() => run(() => api('PUT', 'settings/statusIcons', v), 'تم الحفظ')}>
          حفظ
        </button>
        <button type="button" className="a-btn a-btn--ghost" disabled={busy} onClick={() => setV(DEFAULT_STATUS_ICONS)}>
          الأيقونات الأصلية
        </button>
      </div>
    </div>
  )
}
