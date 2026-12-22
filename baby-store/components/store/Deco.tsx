// رسومات بهوية زهر: زهرة بست بتلات بخط رفيع (نفس رمز الشعار)
import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }

const PETAL = 'M50 42.6C26 28.8 36.2 10.4 50 4C63.8 10.4 74 28.8 50 42.6Z'

export function Bloom({ size = 20, strokeWidth = 5, className = '', ...p }: P) {
  return (
    <svg className={`bloom ${className}`} width={size} height={size} viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinejoin="round" aria-hidden="true" {...p}>
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path key={a} d={PETAL} transform={`rotate(${a} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="4" fill="currentColor" stroke="none" />
    </svg>
  )
}

/** رمز زهر منفرداً */
export function LogoMark({ size = 40 }: { size?: number }) {
  return <Bloom className="logo__mark" size={size} strokeWidth={3.4} style={{ color: 'var(--c-accent)' }} />
}

/** رسم للصفحات الفارغة: قارورة عطر أو سلة أو قلب أو بحث */
export function EmptyIllustration({ kind = 'bottle' }: { kind?: 'bottle' | 'cart' | 'heart' | 'search' }) {
  const line = { fill: 'none', stroke: 'var(--c-accent)', strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg className="illus" viewBox="0 0 200 180" aria-hidden="true">
      <path d="M40 172V88a60 60 0 0 1 120 0v84Z" fill="var(--c-surface)" stroke="var(--c-accent)" strokeWidth="2" />
      <g style={{ ...line, stroke: 'var(--s-primary)' }}>
        {kind === 'bottle' && <path d="M72 98h56v58H72zM90 98V84h20v14M86 68h28v16H86zM84 124h32" />}
        {kind === 'cart' && <path d="M66 92h68l-6 62H72zM84 100V82a16 16 0 0 1 32 0v18" />}
        {kind === 'heart' && <path d="M100 150S66 128 66 104a17 17 0 0 1 34-6 17 17 0 0 1 34 6c0 24-34 46-34 46z" />}
        {kind === 'search' && <path d="M94 132a26 26 0 1 0 0-52 26 26 0 0 0 0 52zM114 126l20 22" />}
      </g>
    </svg>
  )
}

export function WhatsAppIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91A9.86 9.86 0 0 0 12.04 2zm0 18.15h-.01a8.23 8.23 0 0 1-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24a8.2 8.2 0 0 1 8.24 8.25c0 4.54-3.7 8.23-8.23 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28z" />
    </svg>
  )
}

/** أزهار خفيفة في الخلفية (تُعطّل من إعدادات المظهر) */
export function BloomDecor({ enabled = true }: { enabled?: boolean }) {
  if (!enabled) return null
  return (
    <>
      <Bloom className="deco" size={420} strokeWidth={0.7} style={{ top: -150, insetInlineStart: -160 }} />
      <Bloom className="deco" size={300} strokeWidth={0.8} style={{ bottom: -130, insetInlineEnd: -90 }} />
    </>
  )
}

/** أيقونات مبسطة لروابط التواصل الاجتماعي */
export function SocialIcon({ name, size = 18 }: { name: 'instagram' | 'tiktok' | 'snapchat' | 'facebook' | 'x'; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true as const }
  switch (name) {
    case 'instagram':
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'tiktok':
      return (
        <svg {...common} fill="currentColor">
          <path d="M16.5 3c.4 2.2 1.8 3.7 4 3.9v3.1a7.2 7.2 0 0 1-4-1.3v6.4A5.9 5.9 0 1 1 10.6 9v3.2a2.8 2.8 0 1 0 2.8 2.8V3h3.1z" />
        </svg>
      )
    case 'snapchat':
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M12 3c3 0 5 2.2 5 5.2v2.3l1.7-.4c.6 0 .8.7.3 1-.7.5-1.6.8-2 1.1.6 1.6 1.8 3 3.3 3.5-.3.7-1.4 1-2.4 1.1l-.4 1.2c-1-.2-2.1-.1-3 .5-.8.5-1.6.9-2.5.9s-1.7-.4-2.5-.9c-.9-.6-2-.7-3-.5l-.4-1.2c-1-.1-2.1-.4-2.4-1.1 1.5-.5 2.7-1.9 3.3-3.5-.4-.3-1.3-.6-2-1.1-.5-.3-.3-1 .3-1l1.7.4V8.2C7 5.2 9 3 12 3z" />
        </svg>
      )
    case 'facebook':
      return (
        <svg {...common} fill="currentColor">
          <path d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8.1v3h2.5V21h2.9z" />
        </svg>
      )
    case 'x':
      return (
        <svg {...common} fill="currentColor">
          <path d="M17.8 3h3.1l-6.8 7.7 8 10.3h-6.2l-4.9-6.3L5.4 21H2.3l7.2-8.2L1.8 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.5l11.2 14.5z" />
        </svg>
      )
  }
}

export type Logos = { light: string; dark: string }

/** شعار المتجر: نسخة لكل مود، ويُظهر CSS المناسبة منهما */
export function StoreLogo({ logos, name }: { logos: Logos; name: string }) {
  /* eslint-disable @next/next/no-img-element */
  if (logos.light === logos.dark) return <img src={logos.light} alt={name} />
  return (
    <>
      <img className="if-light" src={logos.light} alt={name} />
      <img className="if-dark" src={logos.dark} alt={name} />
    </>
  )
}
