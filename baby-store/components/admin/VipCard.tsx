'use client'

import { useState } from 'react'
import { api, MoneyInput, Switch, useAction } from './ui'
import type { VipSettings } from '@/lib/shared/types'

/** المبلغ الذي يصير عنده العميل «مميزاً» */
export function VipCard({ initial }: { initial: VipSettings }) {
  const [v, setV] = useState(initial)
  const { run, busy } = useAction()
  return (
    <div className="a-card vip-card">
      <div className="vip-card__row">
        <Switch checked={v.enabled} onChange={(x) => setV({ ...v, enabled: x })} label="ميّز العميل إذا بلغت مشترياته" />
        <div className="vip-card__amount">
          <MoneyInput id="vip-amount" value={v.threshold || null} allowEmpty placeholder="1000" onChange={(c) => setV({ enabled: !!c, threshold: c || 0 })} />
        </div>
        <button type="button" className="a-btn" disabled={busy || (v.enabled === initial.enabled && v.threshold === initial.threshold)} onClick={() => run(() => api('PUT', 'settings/vip', v), 'تم الحفظ')}>
          حفظ
        </button>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        تظهر شارة «عميل مميز» بجانب اسمه هنا وفي طلباته، ويصلك تنبيه عندما يبلغ المبلغ. تُحسب كل طلباته عدا الملغي والمسترد، والعميل لا يرى ذلك.
      </p>
    </div>
  )
}
