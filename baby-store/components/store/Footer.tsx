import Link from 'next/link'
import { Mail, MapPin, Phone, Clock, Lock, Truck } from 'lucide-react'
import type { Appearance } from '@/lib/shared/types'
import type { StoreSettings } from '@/lib/shared/types'
import { WhatsAppIcon, SocialIcon, Bloom, StoreLogo, type Logos } from './Deco'

const isUrl = (v: string) => /^https?:\/\//.test(v)
/** اسم الحساب من رابطه */
const handle = (url: string) => url.replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop() || 'انستقرام'

export function Footer({ a, store, whatsapp, logos }: { logos: Logos; a: Appearance; store: StoreSettings; whatsapp: string }) {
  const social = (Object.entries(a.footer.social) as [keyof Appearance['footer']['social'], string][]).filter(([k, v]) => k !== 'instagram' && isUrl(v))
  const instagram = isUrl(a.footer.social.instagram) ? a.footer.social.instagram : null
  const year = new Date().getFullYear()
  return (
    <footer className="footer">
      {a.theme.decorations && <Bloom className="deco" size={360} strokeWidth={0.7} style={{ bottom: -140, insetInlineEnd: -110 }} />}
      <div className="container">
        <div className="footer__grid">
          <div>
            <Link href="/" className="logo" style={{ marginBottom: '0.6rem' }}>
              <StoreLogo logos={logos} name={a.brand.name} />
            </Link>
            <p className="muted small" style={{ maxWidth: 360 }}>
              {a.footer.about}
            </p>
            <div className="footer__contact">
              {instagram && (
                <a href={instagram} target="_blank" rel="noopener noreferrer" aria-label={`انستقرام ${handle(instagram)}`}>
                  <SocialIcon name="instagram" size={22} /> <bdi dir="ltr">{handle(instagram)}</bdi>
                </a>
              )}
              <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" aria-label={`واتساب ${store.whatsappNumber}`}>
                <WhatsAppIcon size={22} /> <bdi className="num">{store.whatsappNumber}</bdi>
              </a>
            </div>
            <div className="stack small footer__info" style={{ marginTop: '0.8rem' }}>
              {store.phone && (
                <a href={`tel:${store.phone.replace(/[^\d+]/g, '')}`} className="row" style={{ gap: 8 }}>
                  <Phone size={17} /> <bdi className="num">{store.phone}</bdi>
                </a>
              )}
              {store.email && (
                <a href={`mailto:${store.email}`} className="row" style={{ gap: 8 }}>
                  <Mail size={17} /> {store.email}
                </a>
              )}
              {store.address && (
                <span className="row" style={{ gap: 8 }}>
                  <MapPin size={17} /> {store.address}
                </span>
              )}
              {store.workingHours && (
                <span className="row" style={{ gap: 8 }}>
                  <Clock size={17} /> {store.workingHours}
                </span>
              )}
            </div>
            {social.length > 0 && (
              <div className="social">
                {social.map(([k, v]) => (
                  <a key={k} href={v} target="_blank" rel="noopener noreferrer" aria-label={k}>
                    <SocialIcon name={k} />
                  </a>
                ))}
              </div>
            )}
          </div>
          {a.footer.columns.map((c) => (
            <div key={c.title}>
              <h3>{c.title}</h3>
              <ul>
                {c.links.map((l) => (
                  <li key={l.href + l.label}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="footer__bottom">
          <span>
            © <span className="num">{year}</span> {a.brand.name} — {a.footer.copyright}
          </span>
          <span>الدفع بالتحويل البنكي/المحافظ وإرسال السند عبر واتساب</span>
        </div>
      </div>
    </footer>
  )
}

export function SlimFooter({ name, whatsapp, delivery, links }: { name: string; whatsapp: string; delivery: string; links: { label: string; href: string }[] }) {
  return (
    <footer className="footer footer--slim">
      <div className="container">
        <ul>
          <li>
            <Lock size={22} aria-hidden="true" /> بياناتك محفوظة
          </li>
          <li>
            <Truck size={22} aria-hidden="true" /> {delivery}
          </li>
          <li>
            <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon size={22} /> نرد على واتساب
            </a>
          </li>
        </ul>
        <p>
          {links.map((l) => (
            <a key={l.href} href={l.href} target="_blank">
              {l.label}
            </a>
          ))}
          <span>
            © <span className="num">{new Date().getFullYear()}</span> {name}
          </span>
        </p>
      </div>
    </footer>
  )
}
