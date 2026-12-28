'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { Coins } from 'lucide-react'
import { useStore } from './StoreProvider'
import { AccountAuth } from './Account'
import { Modal } from './Modal'

const KEY = 'zh_welcome'
const AGAIN_DAYS = 3
/** صفحات فيها العميل منشغل بطلبه أو حسابه */
const QUIET = /^\/(account|cart|checkout|order|track)(\/|$)/

/** نافذة التسجيل عند فتح الموقع لغير المسجلين. من يغلقها لا تعود له إلا بعد أيام */
export function WelcomePop() {
  const { config, hydrated, money, toast, cartOpen, quickViewId } = useStore()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [amount] = useState(config.welcome)
  const quiet = QUIET.test(pathname) || cartOpen || quickViewId != null

  useEffect(() => {
    if (!amount || config.account || !hydrated || quiet || open) return
    const t = setTimeout(() => {
      try {
        if (Date.now() - Number(localStorage.getItem(KEY) || 0) < AGAIN_DAYS * 86400e3) return
        localStorage.setItem(KEY, String(Date.now()))
      } catch {}
      setOpen(true)
    }, 1500)
    return () => clearTimeout(t)
  }, [amount, config.account, hydrated, quiet, open])

  const close = useCallback(() => setOpen(false), [])
  if (!open || !amount) return null
  return (
    <Modal small label="سجّل واحصل على رصيد" onClose={close}>
      <div className="welcome">
        <div className="welcome__head">
          <span className="welcome__icon"><Coins size={28} aria-hidden="true" /></span>
          <h2>
            سجّل واحصل على <b className="num">{money(amount)}</b>
          </h2>
          <p className="muted">رصيد في حسابك، تستخدمه خصماً في طلبك القادم</p>
        </div>
        <AccountAuth
          popup
          defaultPhoneCode={config.defaultPhoneCode}
          onDone={(mode) => {
            close()
            toast(mode === 'register' ? `أهلاً بك، أضفنا ${money(amount)} إلى رصيدك` : 'أهلاً بعودتك', { action: { label: 'حسابي', href: '/account' } })
          }}
        />
      </div>
    </Modal>
  )
}
