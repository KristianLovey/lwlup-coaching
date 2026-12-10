'use client'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import Navbar from '@/app/components/Navbar'
import StarSky from '@/app/components/site/StarSky'
import { Eyebrow } from '@/app/components/site/Eyebrow'
import { useLanguage } from '@/context/LanguageContext'
import '@/app/site.css'

/**
 * 404 u jeziku javnih stranica: "NO LIFT" (neuspjeli pokušaj) i tri sudačka
 * svjetla, uz veliki obrubljeni 404. Bez showpiece animacije, samo ulaz kao
 * u zaglavljima podstranica (.ph-up) i mirno nebo.
 */
const LINKS = [
  ['/team', 'nav.team'],
  ['/treneri', 'nav.coaches'],
  ['/competitions', 'nav.competitions'],
  ['/records', 'nav.records'],
] as const

export default function NotFound() {
  const { t } = useLanguage()

  return (
    <div className="s-page">
      <Navbar variant="solid" />

      <section className="nf">
        <div className="ph-bg" aria-hidden />
        <StarSky className="ph-sky" meteors={false} density={0.75} />

        <div className="s-wrap nf-in">
          <div className="nf-copy">
            <Eyebrow className="ph-up">{t('nf.eyebrow')}</Eyebrow>
            <h1 className="s-h1 nf-title ph-up" style={{ animationDelay: '80ms' }}>
              NO <span className="s-outline">LIFT</span>
            </h1>
            <p className="s-lead nf-desc ph-up" style={{ animationDelay: '200ms' }}>{t('nf.desc')}</p>

            <div className="nf-btns ph-up" style={{ animationDelay: '280ms' }}>
              <Link href="/" className="s-btn">{t('nav.home')} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></Link>
              <Link href="/survey" className="s-btn s-btn--ghost">{t('nav.join')} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></Link>
            </div>

            {/* div, ne <nav>: globals.css na mobitelu svakom <nav> daje visinu navbara */}
            <div role="navigation" className="nf-links ph-up" style={{ animationDelay: '360ms' }} aria-label={t('nf.links')}>
              <span className="nf-links-l">{t('nf.links')}</span>
              {LINKS.map(([href, key]) => (
                <Link key={href} href={href} className="nf-link">{t(key)} <ArrowRight size={13} strokeWidth={2.4} /></Link>
              ))}
            </div>
          </div>

          <div className="nf-art ph-up" style={{ animationDelay: '160ms' }} aria-hidden>
            <div className="nf-num">404</div>
            <div className="nf-judges">
              <div className="nf-lights"><i /><i /><i /></div>
              <span>{t('nf.judges')} · 0 / 3</span>
            </div>
          </div>
        </div>
      </section>

      <style>{`
        .nf { position: relative; overflow: hidden; min-height: 100svh; display: flex; align-items: center;
          padding: calc(var(--s-nav) + clamp(32px, 6vh, 72px)) var(--s-pad-x) clamp(40px, 7vh, 80px); }
        .nf-in { width: 100%; display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); gap: clamp(32px, 5vw, 80px); align-items: center; }
        .nf-copy { position: relative; z-index: 1; }
        .nf-title { font-size: clamp(3.6rem, min(10vw, 17vh), 9rem); line-height: 1; }
        .nf-title .s-outline { -webkit-text-stroke-width: 2.5px; }
        .nf-desc { margin-top: clamp(18px, 3vh, 28px); max-width: 46ch; }
        .nf-btns { display: flex; flex-wrap: wrap; gap: 12px; margin-top: clamp(24px, 4vh, 40px); }

        .nf-links { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 22px; margin-top: clamp(28px, 5vh, 48px); padding-top: clamp(18px, 3vh, 24px); border-top: 1px solid var(--s-line); }
        .nf-links-l { width: 100%; font-size: 0.6rem; font-weight: 800; letter-spacing: 0.28em; color: var(--s-mute); }
        .nf-link { display: inline-flex; align-items: center; gap: 8px; font-size: 0.7rem; font-weight: 800; letter-spacing: 0.2em; color: var(--s-dim); text-decoration: none; transition: color 0.2s, gap 0.3s var(--s-ease); }
        .nf-link svg { color: var(--s-faint); transition: color 0.2s; }
        .nf-link:hover { color: #fff; gap: 12px; }
        .nf-link:hover svg { color: var(--s-accent); }

        .nf-art { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: clamp(18px, 3vh, 30px); }
        .nf-num { font-family: var(--fd); font-weight: 700; font-size: clamp(8rem, min(22vw, 38vh), 20rem); line-height: 0.9; letter-spacing: -0.02em;
          color: transparent; -webkit-text-stroke: 2px rgba(255,255,255,0.22); user-select: none; }
        /* sudačka svjetla: tri crvena = neuspjeli pokušaj; ovdje u boji naglaska */
        .nf-judges { display: flex; flex-direction: column; align-items: center; gap: 12px; }
        .nf-lights { display: flex; gap: clamp(14px, 2vw, 22px); }
        .nf-lights i { width: clamp(22px, 2.4vw, 30px); aspect-ratio: 1; border-radius: 50%; background: var(--s-accent); box-shadow: 0 0 0 4px rgba(155,92,255,0.16), 0 0 24px var(--s-accent-glow); }
        .nf-judges span { font-size: 0.6rem; font-weight: 800; letter-spacing: 0.3em; color: var(--s-mute); }

        @media (max-width: 900px) {
          .nf { align-items: flex-start; }
          .nf-in { grid-template-columns: minmax(0, 1fr); }
          .nf-art { order: -1; flex-direction: row; justify-content: space-between; align-items: center; }
          .nf-num { font-size: clamp(5.5rem, 28vw, 10rem); }
          .nf-judges { align-items: flex-end; }
        }
        @media (max-width: 768px) {
          .s-page section.nf { padding: calc(var(--s-nav) + 28px) 20px 40px !important; }
        }
        @media (max-width: 560px) {
          .nf-title { font-size: clamp(3rem, 16vw, 4rem); }
          .nf-title .s-outline { -webkit-text-stroke-width: 2px; }
          .nf-btns .s-btn { flex: 1 1 auto; }
          .nf-links { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 16px; }
          .nf-links-l { grid-column: 1 / -1; }
          .nf-lights i { width: 18px; }
          .nf-judges span { font-size: 0.54rem; letter-spacing: 0.22em; }
        }
      `}</style>
    </div>
  )
}
