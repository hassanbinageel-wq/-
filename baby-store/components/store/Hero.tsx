'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import type { ImageRef } from '@/lib/shared/types'
import { BloomDecor, Bloom } from './Deco'

export type HeroSlide = {
  id: string
  title: string
  text: string
  buttonText: string
  link: string
  align: 'start' | 'center' | 'end'
  tone: 'light' | 'dark'
  desktop: ImageRef | null
  mobile: ImageRef | null
  /** صورة الهوية الافتراضية: تذوب أطرافها في الخلفية بدل إطار القوس */
  photo?: boolean
}

export function Hero({ slides, decorations }: { slides: HeroSlide[]; decorations: boolean }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (slides.length < 2 || paused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), 6500)
    return () => clearInterval(t)
  }, [slides.length, paused])
  if (!slides.length) return null
  return (
    <section className="hero" aria-roledescription="عرض شرائح" aria-label="العروض الرئيسية" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <BloomDecor enabled={decorations} />
      <div className="hero__track container">
        {slides.map((s, k) => (
          <div key={s.id} className={`hero__slide hero__slide--${s.align} ${s.photo ? 'hero__slide--photo' : ''} ${k === i ? 'is-active' : ''}`} aria-hidden={k !== i} role="group" aria-label={`${k + 1} من ${slides.length}`}>
            <div className="hero__media">
              <div className="hero__arch">
                {s.desktop || s.mobile ? (
                  <picture>
                    {s.mobile && <source media="(max-width: 767px)" srcSet={s.mobile.srcset} sizes={s.photo ? '100vw' : '330px'} />}
                    {s.desktop && <source media="(min-width: 768px)" srcSet={s.desktop.srcset} sizes={s.photo ? '(min-width: 1240px) 700px, 52vw' : '440px'} />}
                    <img src={(s.desktop || s.mobile)!.url} alt="" loading={k === 0 ? 'eager' : 'lazy'} fetchPriority={k === 0 ? 'high' : undefined} />
                  </picture>
                ) : (
                  <div className="hero__art" aria-hidden="true">
                    <Bloom size={210} strokeWidth={2} />
                  </div>
                )}
              </div>
            </div>
            <div className="hero__content">
              {s.title && <h2>{s.title}</h2>}
              {s.text && <p>{s.text}</p>}
              {s.buttonText && s.link && (
                <div className="hero__actions">
                  <Link className="btn btn--lg" href={s.link} tabIndex={k === i ? 0 : -1}>
                    {s.buttonText}
                  </Link>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="hero__dots">
          {slides.map((s, k) => (
            <button key={s.id} type="button" aria-label={`الشريحة ${k + 1}`} aria-current={k === i} onClick={() => setI(k)} />
          ))}
        </div>
      )}
    </section>
  )
}
