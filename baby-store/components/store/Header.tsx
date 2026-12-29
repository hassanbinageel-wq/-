'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Heart, Menu, Search, ShoppingBag, X, ChevronLeft, PackageSearch, UserRound } from 'lucide-react'
import { CurrencySwitch } from './CurrencySwitch'
import { useStore } from './StoreProvider'
import { SearchBox } from './SearchBox'
import { SearchDiscover } from './SearchDiscover'
import { ModeSwitch } from './ModeSwitch'
import { WhatsAppIcon, Bloom, StoreLogo, type Logos } from './Deco'
import type { LinkItem } from '@/lib/shared/types'

type Props = {
  name: string
  logos: Logos
  modeSwitch: boolean
  menu: LinkItem[]
  categories: { name: string; slug: string; image: string | null }[]
  saleCount: number
  announcement: { items: LinkItem[]; bg: string; fg: string } | null
  whatsappUrl: string
}

export function Announcement({ items, bg, fg }: { items: LinkItem[]; bg: string; fg: string }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (items.length < 2) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) return
    const t = setInterval(() => setI((x) => (x + 1) % items.length), 5000)
    return () => clearInterval(t)
  }, [items.length])
  const it = items[i]
  if (!it) return null
  return (
    <div className="announce" style={{ ['--ann-bg' as string]: bg, ['--ann-fg' as string]: fg }}>
      <div className="announce__inner">
        <span key={i} className="announce__item">
          {it.href ? <Link href={it.href}>{it.label}</Link> : it.label}
        </span>
      </div>
    </div>
  )
}

export function Header({ name, logos, modeSwitch, menu, categories, saleCount, announcement, whatsappUrl }: Props) {
  const { cartCount, favorites, setCartOpen, hydrated, config } = useStore()
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const menuBtn = useRef<HTMLButtonElement>(null)
  const searchBtn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  useEffect(() => {
    setMenuOpen(false)
    setSearchOpen(false)
  }, [pathname])

  // Escape يغلق القائمة والبحث ويعيد التركيز للزر الذي فتحهما
  useEffect(() => {
    if (!menuOpen && !searchOpen) return
    const opener = menuOpen ? menuBtn.current : searchBtn.current
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setMenuOpen(false)
      setSearchOpen(false)
      opener?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen, searchOpen])

  useEffect(() => {
    document.body.style.overflow = menuOpen || searchOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen, searchOpen])

  // الأقسام تظهر بصورها أعلى القائمة، فلا تتكرر روابطها أسفلها
  const own = new Set(['/', '/track', '/favorites', '/account', ...(categories.some((c) => c.slug === 'gift-sets') ? ['/products?type=bundle'] : [])])
  const slugs = new Set(categories.map((c) => c.slug))
  const shop = menu.filter((m) => !own.has(m.href) && !(m.href.startsWith('/category/') && slugs.has(decodeURIComponent(m.href.slice(10)))))

  const logo = (
    <Link href="/" className="logo" aria-label={`${name} — الصفحة الرئيسية`}>
      <StoreLogo logos={logos} name={name} />
    </Link>
  )

  return (
    <>
      {announcement && <Announcement {...announcement} />}
      <header className={`header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="container header__bar">
          <div className="header__start">
            <button ref={menuBtn} type="button" className="icon-btn mobile-only" aria-label="القائمة" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
              <Menu size={24} />
            </button>
            <button ref={searchBtn} type="button" className="icon-btn mobile-only" aria-label="بحث" aria-expanded={searchOpen} onClick={() => setSearchOpen(true)}>
              <Search size={22} />
            </button>
            <span className="desktop-only header__search">
              <SearchBox />
            </span>
          </div>
          {logo}
          <div className="header__end">
            <span className="desktop-only">
              <CurrencySwitch />
            </span>
            {modeSwitch && (
              <span className="desktop-only">
                <ModeSwitch />
              </span>
            )}
            <Link href="/account" className="icon-btn" aria-label={config.account ? `حسابي (${config.account.name})` : 'تسجيل الدخول أو إنشاء حساب'}>
              <UserRound size={22} />
              {config.account && <span className="dot-on" aria-hidden="true" />}
            </Link>
            <Link href="/favorites" className="icon-btn desktop-only" aria-label="المفضلة">
              <Heart size={22} />
              {hydrated && favorites.length > 0 && <span className="count">{favorites.length}</span>}
            </Link>
            <button type="button" className="icon-btn" aria-label={`السلة (${cartCount})`} onClick={() => setCartOpen(true)}>
              <ShoppingBag size={22} />
              {hydrated && cartCount > 0 && (
                <span className="count" key={cartCount}>
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
        <nav className="nav container" aria-label="القائمة الرئيسية">
          {menu.map((m) => (
            <Link key={m.href + m.label} href={m.href} aria-current={pathname === m.href ? 'page' : undefined}>
              {m.label}
            </Link>
          ))}
        </nav>
      </header>

      {searchOpen && (
        <div className="search-overlay" role="dialog" aria-modal="true" aria-label="البحث">
          <div className="row" style={{ marginBottom: '0.5rem' }}>
            <div className="grow">
              <SearchBox autoFocus onNavigate={() => setSearchOpen(false)} onTerm={setTerm} />
            </div>
            <button type="button" className="icon-btn" aria-label="إغلاق البحث" onClick={() => setSearchOpen(false)}>
              <X size={24} />
            </button>
          </div>
          {term.length < 2 && <SearchDiscover categories={categories} onNavigate={() => setSearchOpen(false)} />}
        </div>
      )}

      {menuOpen && (
        <>
          <div className="drawer-backdrop" onClick={() => setMenuOpen(false)} />
          <aside className="drawer drawer--start" role="dialog" aria-modal="true" aria-label="القائمة">
            <div className="drawer__head">
              {logo}
              <button type="button" className="icon-btn" aria-label="إغلاق" onClick={() => setMenuOpen(false)}>
                <X size={22} />
              </button>
            </div>
            <div className="drawer__body">
              {categories.length > 0 && (
                <>
                  <h3>الأقسام</h3>
                  <div className="menu-cats">
                    {categories.map((c) => (
                      <Link key={c.slug} href={`/category/${encodeURIComponent(c.slug)}`} onClick={() => setMenuOpen(false)}>
                        <span>{c.image ? <img src={c.image} alt="" loading="lazy" /> : <Bloom size={40} />}</span>
                        {c.name}
                      </Link>
                    ))}
                  </div>
                </>
              )}
              {shop.length > 0 && (
                <>
                  <h3>تسوّق</h3>
                  <ul className="menu-list">
                    {shop.map((m) => (
                      <li key={m.href + m.label}>
                        <Link href={m.href} onClick={() => setMenuOpen(false)}>
                          <span>
                            {m.label}
                            {m.href === '/products?sale=1' && saleCount > 0 && <span className="menu-count num">{saleCount}</span>}
                          </span>
                          <ChevronLeft size={18} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <h3>حسابي</h3>
              <ul className="menu-list">
                <li>
                  <Link href="/track">
                    تتبع طلبك <PackageSearch size={18} />
                  </Link>
                </li>
                <li>
                  <Link href="/favorites">
                    المفضلة <Heart size={18} />
                  </Link>
                </li>
                <li>
                  <Link href="/account">
                    {config.account ? 'حسابي وطلباتي' : 'تسجيل الدخول / حساب جديد'} <UserRound size={18} />
                  </Link>
                </li>
                {modeSwitch && (
                  <li>
                    <ModeSwitch wide />
                  </li>
                )}
              </ul>
            </div>
            <div className="drawer__foot">
              <a className="btn btn--wa btn--block" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon /> تواصل معنا عبر واتساب
              </a>
            </div>
          </aside>
        </>
      )}
    </>
  )
}
