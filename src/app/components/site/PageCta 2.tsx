'use client'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import LogoMark from '@/app/components/home/LogoMark'
import { useReveal } from './use-reveal'

/** Završni poziv na akciju (isti kao na naslovnici): naslov u dva retka, zadnja riječ obrubljena. */
export default function PageCta({ eyebrow, title, sub, primary, secondary }: {
  eyebrow?: string
  title: string
  sub?: string
  primary: { href: string; label: string }
  secondary?: { href: string; label: string }
}) {
  const rv = useReveal()
  const words = title.trim().split(/\s+/)
  return (
    <section className="s-cta s-section">
      <LogoMark className="s-cta-mark" static />
      <div ref={rv.ref} className={'s-wrap s-cta-in ' + rv.cls}>
        {eyebrow && <div className="s-eyebrow">{eyebrow}</div>}
        <h2 className="s-cta-title">
          {words.length < 2 ? title : <>{words.slice(0, -1).join(' ')}<br /><span className="s-outline">{words[words.length - 1]}</span></>}
        </h2>
        {sub && <p className="s-lead s-cta-sub">{sub}</p>}
        <div className="s-cta-btns">
          <Link href={primary.href} className="s-btn">{primary.label} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></Link>
          {secondary && <Link href={secondary.href} className="s-btn s-btn--ghost">{secondary.label} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></Link>}
        </div>
      </div>
    </section>
  )
}
