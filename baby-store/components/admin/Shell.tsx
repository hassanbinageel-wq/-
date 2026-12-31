'use client'

import { Bloom } from '@/components/store/Deco'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  LayoutDashboard, ShoppingBag, Users, Package, FolderTree, Boxes, BarChart3, TicketPercent, Landmark,
  Palette, FileText, MessageCircle, Settings, Menu, Bell, BellRing, Volume2, VolumeX, LogOut, ExternalLink, HeartHandshake,
} from 'lucide-react'
import { api, useAdmin } from './ui'
import type { Permission } from '@/lib/shared/constants'

type Page = { href: string; label: string; perm?: Permission | Permission[] }
/** صفحة واحدة، أو قسم يجمع عدة صفحات تظهر كأزرار أعلى الصفحة */
type Item = { label: string; icon: typeof LayoutDashboard; count?: number } & ((Page & { pages?: undefined }) | { pages: Page[] })

export function AdminShell({ children, storeName, counts }: { children: ReactNode; storeName: string; counts: { pending: number; review: number; followup: number } }) {
  const { user, can } = useAdmin()
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [pathname])

  const groups: { title: string; items: Item[] }[] = [
    {
      title: 'كل يوم',
      items: [
        { href: '/admin', label: 'الرئيسية', icon: LayoutDashboard },
        { href: '/admin/orders', label: 'الطلبات', icon: ShoppingBag, perm: ['orders', 'payments'], count: counts.pending + counts.review },
        { href: '/admin/customers', label: 'العملاء', icon: Users, perm: 'orders' },
        { href: '/admin/followup', label: 'المتابعة والولاء', icon: HeartHandshake, perm: 'orders', count: counts.followup },
        { href: '/admin/reports', label: 'التقارير', icon: BarChart3, perm: 'owner' },
      ],
    },
    {
      title: 'المنتجات',
      items: [
        {
          label: 'المنتجات', icon: Package,
          pages: [
            { href: '/admin/products', label: 'المنتجات', perm: 'products' },
            { href: '/admin/import', label: 'استيراد وتصدير CSV', perm: 'products' },
          ],
        },
        { href: '/admin/categories', label: 'الأقسام', icon: FolderTree, perm: 'products' },
        { href: '/admin/inventory', label: 'المخزون', icon: Boxes, perm: 'products' },
      ],
    },
    {
      title: 'البيع',
      items: [
        {
          label: 'الخصومات والهدايا', icon: TicketPercent,
          pages: [
            { href: '/admin/coupons', label: 'كوبونات الخصم', perm: 'owner' },
            { href: '/admin/spend-gift', label: 'هدية المبلغ', perm: 'owner' },
            { href: '/admin/gifts', label: 'الهدايا والتخصيص', perm: 'owner' },
          ],
        },
        {
          label: 'الدفع والتوصيل', icon: Landmark,
          pages: [
            { href: '/admin/transfer-methods', label: 'وسائل التحويل', perm: 'owner' },
            { href: '/admin/shipping', label: 'التوصيل والاستلام', perm: 'owner' },
          ],
        },
        { href: '/admin/messages', label: 'رسائل واتساب', icon: MessageCircle, perm: 'owner' },
      ],
    },
    {
      title: 'المتجر',
      items: [
        { href: '/admin/appearance', label: 'مظهر المتجر', icon: Palette, perm: 'owner' },
        { href: '/admin/pages', label: 'الصفحات والأسئلة', icon: FileText, perm: 'owner' },
        {
          label: 'الإعدادات', icon: Settings,
          pages: [
            { href: '/admin/settings', label: 'عام', perm: 'owner' },
            { href: '/admin/account', label: 'حسابي' },
            { href: '/admin/users', label: 'المستخدمون', perm: 'owner' },
            { href: '/admin/shayyek', label: 'ربط شيّك', perm: 'owner' },
            { href: '/admin/backups', label: 'النسخ الاحتياطي', perm: 'owner' },
          ],
        },
      ],
    },
  ]

  const isActive = (href: string) => (href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`))
  // الموظف الذي يرى صفحة واحدة من قسم مدموج (مثل «حسابي») يراها باسمها
  const nav = groups
    .map((g) => ({
      title: g.title,
      items: g.items.flatMap((i) => {
        const pages = (i.pages || [i]).filter((x) => !x.perm || can(x.perm))
        return pages.length ? [{ icon: i.icon, count: i.count, label: pages.length > 1 ? i.label : pages[0].label, pages, active: pages.some((x) => isActive(x.href)) }] : []
      }),
    }))
    .filter((g) => g.items.length)
  const current = nav.flatMap((g) => g.items).find((i) => i.active)
  // تظهر الصفحات الفرعية في الصفحات الرئيسية للقسم فقط، لا داخل منتج مفتوح مثلاً
  const subs = current && current.pages.length > 1 && current.pages.some((x) => x.href === pathname) ? current.pages : null

  const logout = async () => {
    await api('POST', 'auth/logout').catch(() => {})
    router.replace('/admin/login')
  }

  return (
    <div className="a-layout">
      {open && <div className="a-backdrop" onClick={() => setOpen(false)} />}
      <aside className={`a-side ${open ? 'is-open' : ''}`} aria-label="قائمة لوحة التحكم">
        <div className="a-side__brand">
          <Bloom size={26} style={{ color: '#ebd2bd', flexShrink: 0 }} /> {storeName}
        </div>
        <nav className="a-nav">
          {nav.map((g) => (
            <div key={g.title} style={{ display: 'contents' }}>
              <div className="a-nav__group">{g.title}</div>
              {g.items.map((i) => (
                <Link key={i.pages[0].href} href={i.pages[0].href} aria-current={i.active ? 'page' : undefined}>
                  <i.icon size={18} /> {i.label}
                  {!!i.count && <span className="count num">{i.count}</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div style={{ borderTop: '1px solid rgb(255 255 255 / 10%)', marginTop: '1rem', paddingTop: '0.8rem' }} className="a-nav">
          <a href="/" target="_blank" rel="noopener noreferrer">
            <ExternalLink size={18} /> عرض المتجر
          </a>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault()
              logout()
            }}
          >
            <LogOut size={18} /> تسجيل الخروج
          </a>
        </div>
      </aside>
      <div className="a-main">
        <header className="a-top no-print">
          <button type="button" className="a-icon-btn a-hide-d" aria-label="القائمة" onClick={() => setOpen(true)}>
            <Menu size={22} />
          </button>
          <span className="a-top__title">{current?.label || 'لوحة التحكم'}</span>
          <Notifications />
          <span className="small muted a-hide-m">{user.name}</span>
        </header>
        <main className="a-content">
          {subs && (
            <nav className="a-subnav no-print" aria-label={current!.label}>
              {subs.map((x) => (
                <Link key={x.href} href={x.href} aria-current={x.href === pathname ? 'page' : undefined}>
                  {x.label}
                </Link>
              ))}
            </nav>
          )}
          {children}
        </main>
      </div>
    </div>
  )
}

type Note = { id: number; title: string; body: string; link: string; created_at: string }

function chime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const notes = [880, 1174.7]
    notes.forEach((f, i) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18)
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i * 0.18 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.5)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + i * 0.18)
      o.stop(ctx.currentTime + i * 0.18 + 0.55)
    })
  } catch {}
}

function Notifications() {
  const [data, setData] = useState<{ items: Note[]; unread: number; latestId: number } | null>(null)
  const [open, setOpen] = useState(false)
  const [sound, setSound] = useState(false)
  const lastId = useRef<number | null>(null)
  const router = useRouter()

  useEffect(() => {
    try {
      setSound(localStorage.getItem('gh_admin_sound') === '1')
    } catch {}
  }, [])

  useEffect(() => {
    let stop = false
    const load = async () => {
      try {
        const d = await api<{ items: Note[]; unread: number; latestId: number }>('GET', 'notifications')
        if (stop) return
        if (lastId.current !== null && d.latestId > lastId.current) {
          if (localStorage.getItem('gh_admin_sound') === '1') chime()
          router.refresh()
        }
        lastId.current = d.latestId
        setData(d)
        // نضيف عدد الإشعارات قبل عنوان الصفحة الحالي بدل استبداله
        const base = document.title.replace(/^\(\d+\)\s*/, '')
        document.title = d.unread ? `(${d.unread}) ${base}` : base
      } catch {}
    }
    // كل طلب يستهلك من رصيد الاستضافة: دقيقة واللوحة أمامك، و3 دقائق وهي في الخلفية
    let t: ReturnType<typeof setTimeout>
    const tick = async () => {
      clearTimeout(t)
      await load()
      if (stop) return
      clearTimeout(t)
      t = setTimeout(tick, document.hidden ? 180_000 : 60_000)
    }
    const back = () => {
      if (!document.hidden) void tick()
    }
    void tick()
    document.addEventListener('visibilitychange', back)
    return () => {
      stop = true
      clearTimeout(t)
      document.removeEventListener('visibilitychange', back)
    }
  }, [router])

  const toggleOpen = async () => {
    const next = !open
    setOpen(next)
    if (next && data?.latestId) {
      await api('POST', 'notifications/seen', { id: data.latestId }).catch(() => {})
      setData((d) => (d ? { ...d, unread: 0 } : d))
    }
  }

  const toggleSound = () => {
    const v = !sound
    setSound(v)
    try {
      localStorage.setItem('gh_admin_sound', v ? '1' : '0')
    } catch {}
    if (v) chime()
  }

  return (
    <div style={{ position: 'relative' }}>
      <button type="button" className="a-icon-btn" aria-label={sound ? 'إيقاف صوت الإشعارات' : 'تشغيل صوت الإشعارات'} title={sound ? 'الصوت مفعل' : 'الصوت متوقف'} onClick={toggleSound}>
        {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
      </button>
      <button type="button" className="a-icon-btn" aria-label={data?.unread ? `الإشعارات، ${data.unread} غير مقروءة` : 'الإشعارات'} aria-expanded={open} onClick={toggleOpen}>
        {data?.unread ? <BellRing size={20} /> : <Bell size={20} />}
        {!!data?.unread && <span className="dot num">{data.unread}</span>}
      </button>
      {open && (
        <div className="a-card" style={{ position: 'absolute', insetInlineEnd: 0, top: '110%', width: 330, maxHeight: 420, overflow: 'auto', zIndex: 60, boxShadow: '0 20px 50px rgb(0 0 0 / 15%)', padding: '0.6rem' }}>
          <b style={{ display: 'block', padding: '0.3rem 0.4rem' }}>الإشعارات</b>
          {!data?.items.length && <p className="muted small" style={{ padding: '0.4rem' }}>لا توجد إشعارات</p>}
          {data?.items.map((n) => (
            <Link key={n.id} href={n.link || '/admin'} onClick={() => setOpen(false)} style={{ display: 'block', padding: '0.5rem', borderRadius: 8, textDecoration: 'none' }} className="a-notif">
              <b style={{ fontSize: '0.88rem' }}>{n.title}</b>
              <div className="small muted">{n.body}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
