'use client'
import Link from 'next/link'
import Image from 'next/image'
import type { ReactNode } from 'react'
import { Instagram } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'
import { LEGAL, legalLines, contactLabel, contactHref, phoneE164 } from '@/lib/legal'
import { EmailLink } from './EmailLink'

/**
 * Podnožje: gore stupci (klub, navigacija, klub, brojke), u sredini pojas s
 * podacima o pružatelju usluge (Zakon o elektroničkoj trgovini čl. 6 — naziv,
 * sjedište, kontakt), dolje copyright i pravila. Podaci dolaze iz legal.ts.
 */

/** Oznaka iznad stupca / bloka — isti stil svugdje u podnožju. */
function Eyebrow({ children }: { children: ReactNode }) {
  return <div className="ft-eyebrow">{children}</div>
}

export default function Footer() {
  const { t } = useLanguage()

  const NAV: [string, string][] = [
    [t('footer.links.powerlifting'), '/#info'],
    [t('footer.links.about'),        '/#club'],
    [t('footer.links.coach'),        '/#coach'],
    [t('footer.links.system'),       '/#system'],
    [t('footer.links.training'),     '/training'],
  ]
  const CLUB: [string, string][] = [
    [t('footer.links.survey'),       '/survey'],
    [t('footer.links.competitions'), '/competitions'],
    [t('footer.links.team'),         '/team'],
  ]
  const STATS = [
    { val: '10+',  key: 'footer.stats.competitors' as const },
    { val: '12',   key: 'footer.stats.records'     as const },
    { val: '6',    key: 'footer.stats.european'    as const },
    { val: '2026', key: 'footer.stats.founded'     as const },
  ]

  return (
    <footer className="ft">

      {/* ── STUPCI ─────────────────────────────────────────────── */}
      <div className="ft-wrap ft-main">
        <div className="ft-grid">

          <div>
            <Image src="/slike/logopng.png" alt="LWL UP" width="96" height="70" style={{ display: 'block', marginBottom: '28px' }} />
            <p className="ft-desc">{t('footer.desc')}</p>
            <a href={LEGAL.instagram} target="_blank" rel="noopener noreferrer" aria-label="LWL UP na Instagramu" className="ft-social">
              <Instagram size={15} />
            </a>
          </div>

          {/* div, ne <nav>: globals.css na mobitelu svakom <nav> daje visinu 64px (navbar) */}
          <div role="navigation" aria-label={t('footer.nav')}>
            <Eyebrow>{t('footer.nav')}</Eyebrow>
            <div className="ft-links">
              {NAV.map(([label, href]) => <Link key={href} href={href} className="ft-link" prefetch={href === '/training' ? false : undefined}>{label}</Link>)}
            </div>
          </div>

          <div role="navigation" aria-label={t('footer.club')}>
            <Eyebrow>{t('footer.club')}</Eyebrow>
            <div className="ft-links">
              {CLUB.map(([label, href]) => <Link key={href} href={href} className="ft-link">{label}</Link>)}
            </div>
          </div>

          <div>
            <Eyebrow>{t('footer.stats')}</Eyebrow>
            <div className="ft-stats">
              {STATS.map((s, i) => (
                <div key={i} className="ft-stat">
                  <span className="ft-stat-val">{s.val}</span>
                  <span className="ft-stat-label">{t(s.key)}</span>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>

      {/* ── KONTAKT I PODACI O KLUBU (ZET čl. 6) ─────────────────── */}
      <div className="ft-band">
        <div className="ft-wrap ft-contact">
          {legalLines().length > 0 && (
            <div>
              <Eyebrow>{t('footer.contact.seat')}</Eyebrow>
              {legalLines().map((line, i) => <div key={i} className="ft-value">{line}</div>)}
            </div>
          )}
          <div>
            <Eyebrow>{t('footer.contact.area')}</Eyebrow>
            <div className="ft-value">{t('footer.area')}</div>
          </div>
          {LEGAL.phone && (
            <div>
              <Eyebrow>{t('footer.contact.phone')}</Eyebrow>
              <a href={`tel:${phoneE164()}`} className="ft-value ft-value-link">{LEGAL.phone}</a>
            </div>
          )}
          <div>
            <Eyebrow>{t('footer.contact.email')}</Eyebrow>
            {LEGAL.email
              ? <EmailLink className="ft-value ft-value-link" fallback="—" />
              : <a href={contactHref()} target="_blank" rel="noopener noreferrer" className="ft-value ft-value-link">{contactLabel()}</a>}
          </div>
        </div>
      </div>

      {/* ── DONJA TRAKA ───────────────────────────────────────── */}
      <div className="ft-wrap ft-bottom">
        <span>© 2026 LWL UP POWERLIFTING · {t('footer.rights')}</span>
        <Link href="/pravila" className="ft-bottom-link">{t('footer.legal')}</Link>
        <span>{t('footer.designed')} <span style={{ color: 'rgba(255,255,255,0.8)' }}>Kristian Lovey</span></span>
      </div>

      <style>{`
        .ft { background: var(--s-bg-2, #101010); border-top: 1px solid var(--s-line, rgba(255,255,255,0.11)); font-family: var(--fm); color: #fff; }
        .ft-wrap { max-width: calc(var(--s-max, 1320px) + 2 * var(--s-pad-x, 60px)); margin: 0 auto; padding-left: var(--s-pad-x, 60px); padding-right: var(--s-pad-x, 60px); box-sizing: border-box; }

        .ft-main { padding-top: clamp(64px, 8vw, 104px); padding-bottom: clamp(56px, 7vw, 88px); }
        .ft-grid { display: grid; grid-template-columns: 1.5fr 1fr 1fr 1.2fr; gap: clamp(40px, 5vw, 80px); align-items: start; }

        .ft-eyebrow { display: flex; align-items: center; gap: 10px; font-size: 0.6rem; letter-spacing: 0.3em; color: rgba(255,255,255,0.55); font-weight: 800; margin-bottom: 24px; text-transform: uppercase; }
        .ft-eyebrow::before { content: ''; width: 14px; height: 2px; background: var(--s-accent, #9b5cff); }
        .ft-desc { color: rgba(255,255,255,0.6); font-size: 0.86rem; line-height: 1.85; margin: 0 0 32px; max-width: 300px; }

        .ft-social { width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border: 1px solid rgba(255,255,255,0.22); color: #fff; text-decoration: none; transition: border-color 0.25s, color 0.25s, background 0.25s; }
        .ft-social:hover { border-color: #fff; color: #000; background: #fff; }

        .ft-links { display: flex; flex-direction: column; gap: 18px; }
        .ft-link { font-size: 0.92rem; color: rgba(255,255,255,0.7); text-decoration: none; width: fit-content; transition: color 0.25s, transform 0.25s; }
        .ft-link:hover { color: #fff; transform: translateX(5px); }

        .ft-stat { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding: 16px 0; border-bottom: 1px solid rgba(255,255,255,0.1); }
        .ft-stat:first-child { padding-top: 0; }
        .ft-stat:last-child { border-bottom: none; }
        .ft-stat-val { font-family: var(--fd); font-size: 1.8rem; font-weight: 700; line-height: 1; color: #fff; }
        .ft-stat-label { font-size: 0.72rem; color: rgba(255,255,255,0.55); letter-spacing: 0.06em; text-align: right; }

        .ft-band { border-top: 1px solid rgba(255,255,255,0.1); border-bottom: 1px solid rgba(255,255,255,0.1); background: var(--s-bg, #0a0a0a); }
        .ft-contact { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 32px 48px; padding-top: 40px; padding-bottom: 40px; }
        .ft-contact .ft-eyebrow { margin-bottom: 12px; font-size: 0.54rem; letter-spacing: 0.32em; }
        .ft-value { display: block; font-size: 0.86rem; line-height: 1.75; color: rgba(255,255,255,0.75); overflow-wrap: anywhere; }
        .ft-value-link { text-decoration: none; width: fit-content; border-bottom: 1px solid rgba(255,255,255,0.22); transition: color 0.2s, border-color 0.2s; }
        .ft-value-link:hover { color: #fff; border-bottom-color: #fff; }

        .ft-bottom { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 14px 32px; padding-top: 28px; padding-bottom: 36px; font-size: 0.66rem; letter-spacing: 0.1em; color: rgba(255,255,255,0.5); text-transform: uppercase; }
        .ft-bottom > :last-child { justify-self: end; text-align: right; }
        .ft-bottom-link { color: rgba(255,255,255,0.6); text-decoration: none; transition: color 0.2s; }
        .ft-bottom-link:hover { color: #fff; }

        @media (max-width: 1024px) {
          .ft-grid { grid-template-columns: 1fr 1fr; }
          .ft-contact { grid-template-columns: 1fr 1fr; }
        }
        @media (max-width: 768px) {
          .ft-wrap { padding-left: 20px; padding-right: 20px; }
          .ft-grid { grid-template-columns: 1fr 1fr; gap: 44px 24px; }
          .ft-grid > :first-child, .ft-grid > :last-child { grid-column: 1 / -1; }
          .ft-links { gap: 14px; }
          .ft-contact { gap: 28px; }
          .ft-bottom { grid-template-columns: 1fr; justify-items: start; }
          .ft-bottom > :last-child { justify-self: start; text-align: left; }
        }
        /* mobitel: brojke u jednom retku, kontakt u dva stupca, manji razmaci */
        @media (max-width: 560px) {
          .ft-main { padding-top: 44px; padding-bottom: 36px; }
          .ft-grid { gap: 32px 20px; }
          .ft-grid > div > img { width: 72px; height: auto; margin-bottom: 18px !important; }
          .ft-desc { font-size: 0.82rem; line-height: 1.65; margin-bottom: 18px; max-width: none; }
          .ft-eyebrow { margin-bottom: 14px; }
          .ft-links { gap: 10px; }
          .ft-link { font-size: 0.86rem; }
          .ft-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.1); }
          .ft-stat { flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 6px; padding: 12px 10px !important; border-bottom: none; background: var(--s-bg-2, #101010); }
          .ft-stat-val { font-size: 1.3rem; }
          .ft-stat-label { font-size: 0.58rem; line-height: 1.3; text-align: left; letter-spacing: 0.02em; }
          .ft-contact { grid-template-columns: 1fr 1fr; gap: 20px 16px; padding-top: 26px; padding-bottom: 26px; }
          .ft-contact > :last-child { grid-column: 1 / -1; }
          .ft-value { font-size: 0.8rem; line-height: 1.6; }
          .ft-bottom { gap: 8px; padding-top: 20px; padding-bottom: 26px; font-size: 0.6rem; }
        }
      `}</style>
    </footer>
  )
}
