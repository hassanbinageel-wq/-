'use client'

import { Moon, Sun } from 'lucide-react'

/** تبديل المود اللايت والدارك. يُحفظ اختيار الزائر في ملف تعريف، وبدونه يتبع المتجر إعداد جهازه */
export function ModeSwitch({ wide }: { wide?: boolean }) {
  const toggle = () => {
    const root = document.documentElement
    const now = root.dataset.mode || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    const next = now === 'dark' ? 'light' : 'dark'
    root.dataset.mode = next
    document.cookie = `zh_mode=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`
    // لون شريط المتصفح في الجوال
    const bg = getComputedStyle(root).getPropertyValue('--c-bg').trim()
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', bg))
  }
  // النص والأيقونة يبدلهما CSS حسب المود الظاهر، فلا يختلف عرض الخادم عن المتصفح
  return (
    <button type="button" className={wide ? 'mode-row' : 'icon-btn'} onClick={toggle} title={wide ? undefined : 'تبديل المود'}>
      <span className="if-light mode-label">
        {wide ? 'المود الدارك' : <span className="sr-only">المود الدارك</span>} <Moon size={wide ? 18 : 22} aria-hidden="true" />
      </span>
      <span className="if-dark mode-label">
        {wide ? 'المود اللايت' : <span className="sr-only">المود اللايت</span>} <Sun size={wide ? 18 : 22} aria-hidden="true" />
      </span>
    </button>
  )
}
