'use client'
import { useEffect, useState } from 'react'
import { RotateCw } from 'lucide-react'
import '@/app/site.css'

/**
 * Ekran za grešku (error.tsx i global-error.tsx) u stilu 404 stranice: "MISSED
 * LIFT" i sudačka svjetla, dva crvena gase pokušaj.
 *
 * Namjerno bez Navbara, konteksta i prijevoda iz lib/i18n: prikazuje se kad je
 * nešto od toga puklo. Zato i obični <a> i puno učitavanje stranice umjesto
 * reset(), koji ne pomaže kad je preglednik ostao na staroj verziji nakon objave.
 */
const TEXT = {
  hr: { eyebrow: 'GREŠKA', desc: 'Stranica se nije uspjela učitati. Osvježi je i pokušaj ponovno. Ako se greška ponovi, vrati se na početnu.', retry: 'OSVJEŽI', home: 'POČETNA', judges: 'SUCI', code: 'Kod greške' },
  en: { eyebrow: 'ERROR', desc: 'The page failed to load. Refresh it and try again. If the error comes back, return to the home page.', retry: 'REFRESH', home: 'HOME', judges: 'JUDGES', code: 'Error code' },
}

export default function ErrorScreen({ digest }: { digest?: string }) {
  const [lang, setLang] = useState<'hr' | 'en'>('hr')
  useEffect(() => {
    try { if (localStorage.getItem('lwlup-lang') === 'en') setLang('en') } catch {}
  }, [])
  const t = TEXT[lang]

  return (
    <div className="s-page">
      <section className="er" role="alert">
        <div className="ph-bg" aria-hidden />
        <div className="s-wrap er-in">
          <div className="er-copy">
            <div className="s-eyebrow ph-up">{t.eyebrow}</div>
            <h1 className="s-h1 er-title ph-up" style={{ animationDelay: '80ms' }}>MISSED <span className="s-outline">LIFT</span></h1>
            <p className="s-lead er-desc ph-up" style={{ animationDelay: '200ms' }}>{t.desc}</p>
            <div className="er-btns ph-up" style={{ animationDelay: '280ms' }}>
              <button type="button" className="s-btn" onClick={() => window.location.reload()}>{t.retry} <RotateCw size={15} strokeWidth={2.4} /></button>
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/" className="s-btn s-btn--ghost">{t.home}</a>
            </div>
            {digest && <p className="er-code">{t.code}: {digest}</p>}
          </div>
          <div className="er-judges ph-up" style={{ animationDelay: '160ms' }} aria-hidden>
            <div className="er-lights"><i className="is-on" /><i /><i className="is-on" /></div>
            <span>{t.judges} · 1 / 3</span>
          </div>
        </div>
      </section>

      <style>{`
        .er { position: relative; overflow: hidden; min-height: 100svh; display: flex; align-items: center; padding: clamp(40px, 7vh, 80px) var(--s-pad-x); }
        .er-in { width: 100%; display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr); gap: clamp(32px, 5vw, 80px); align-items: center; }
        .er-title { font-size: clamp(3.4rem, min(10vw, 17vh), 9rem); line-height: 1; }
        .er-title .s-outline { -webkit-text-stroke-width: 2.5px; }
        .er-desc { margin-top: clamp(18px, 3vh, 28px); max-width: 46ch; }
        .er-btns { display: flex; flex-wrap: wrap; gap: 12px; margin-top: clamp(24px, 4vh, 40px); }
        .s-page .er-code { margin: 26px 0 0; font-size: 0.74rem; color: var(--s-mute); font-variant-numeric: tabular-nums; }
        .er-judges { display: flex; flex-direction: column; align-items: center; gap: clamp(20px, 3vh, 30px); }
        .er-lights { display: flex; gap: clamp(14px, 1.8vw, 26px); }
        .er-lights i { width: clamp(56px, 7vw, 104px); aspect-ratio: 1; border-radius: 50%; border: 2px solid rgba(255,255,255,0.28); }
        .er-lights i.is-on { border-color: var(--s-accent); background: var(--s-accent); box-shadow: 0 0 0 8px rgba(155,92,255,0.14), 0 0 64px var(--s-accent-glow); }
        .er-judges span { font-size: 0.62rem; font-weight: 800; letter-spacing: 0.3em; color: var(--s-mute); }
        @media (max-width: 900px) {
          .er-in { grid-template-columns: minmax(0, 1fr); }
          .er-judges { order: -1; align-items: flex-start; gap: 16px; }
          .er-lights i { width: 44px; }
        }
        @media (max-width: 768px) { .s-page section.er { padding: 40px 20px !important; } }
        @media (max-width: 560px) {
          .er-title { font-size: clamp(3rem, 17vw, 4.2rem); }
          .er-title .s-outline { display: block; -webkit-text-stroke-width: 2px; }
          .er-btns .s-btn { flex: 1 1 auto; }
        }
      `}</style>
    </div>
  )
}
