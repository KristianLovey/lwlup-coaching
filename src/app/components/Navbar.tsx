'use client'
import { useState, useEffect, useCallback } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import LogoMark from './home/LogoMark'
import { usePathname } from 'next/navigation'
import { ArrowRight, X } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'
import MeetAnnouncement from './MeetAnnouncement'
import { hasAuthCookie } from '@/lib/auth-cookie'
import '@/app/site.css'

// Supabase u zasebnom chunku — učitava se tek ako postoji auth cookie.
const NavAuthProbe = dynamic(() => import('./NavAuthProbe'), { ssr: false })


type NavbarProps = {
  variant?: 'transparent' | 'solid'
  backLink?: { href: string; label: string }
  simple?: boolean
}

export default function Navbar({ variant = 'transparent', backLink, simple }: NavbarProps) {
  const pathname = usePathname()
  const [pastScrollThreshold, setPastScrollThreshold] = useState(false)
  const [menuOpen, setMenuOpen]       = useState(false)
  const [homeOpen, setHomeOpen]       = useState(false)
  const [mHomeOpen, setMHomeOpen]     = useState(false) // isti dropdown, mobilna verzija
  const [loggedIn, setLoggedIn]       = useState(false)
  const [authChecked, setAuthChecked] = useState(false)
  const { lang, setLang, t } = useLanguage()

  // Sekcije naslovnice → grupirane pod "HOME" dropdown; zasebne stranice ostaju top-level
  const HOME_ANCHORS: [string, string][] = [
    [t('nav.about'),        '#club'],
    [t('nav.founders'),     '#coach'],
    [t('nav.powerlifting'), '#info'],
    [t('nav.categories'),   '#kategorije'],
    [t('nav.system'),       '#system'],
    [t('nav.faq'),          '#faq'],
  ]
  const PAGE_LINKS: [string, string][] = [
    [t('nav.team'),         '/team'],
    [t('nav.coaches'),      '/treneri'],
    [t('nav.competitions'), '/competitions'],
    [t('nav.records'),      '/records'],
  ]

  // resolve anchor links: on non-home pages, prepend '/'
  const resolveHref = (href: string) => {
    if (href.startsWith('#') && pathname !== '/') return '/' + href
    return href
  }

  // ── Auth state ────────────────────────────────────────────────────
  // Bez cookieja preskačemo Supabase u cijelosti; s cookiejem ga učitava
  // <NavAuthProbe/>, koji provjeri je li sesija stvarno još valjana.
  const [needsProbe, setNeedsProbe] = useState(false)
  useEffect(() => {
    if (hasAuthCookie()) setNeedsProbe(true)
    else { setLoggedIn(false); setAuthChecked(true) }
  }, [])

  // Stabilna referenca — inline arrow bi svaki render ponovno pretplaćivao probe.
  const onAuthResolve = useCallback((isLoggedIn: boolean) => {
    setLoggedIn(isLoggedIn)
    setAuthChecked(true)
  }, [])

  // ── Scroll listener ───────────────────────────────────────────────
  useEffect(() => {
    if (variant !== 'transparent') return
    const fn = () => setPastScrollThreshold(window.scrollY > 80)
    window.addEventListener('scroll', fn, { passive: true })
    return () => window.removeEventListener('scroll', fn)
  }, [variant])

  useEffect(() => {
    const fn = () => { if (window.innerWidth > 1023) setMenuOpen(false) }
    window.addEventListener('resize', fn)
    return () => window.removeEventListener('resize', fn)
  }, [])

  useEffect(() => {
    if (!menuOpen) setMHomeOpen(false)
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    if (menuOpen) document.body.classList.add('nav-open')
    else document.body.classList.remove('nav-open')
    return () => { document.body.style.overflow = ''; document.body.classList.remove('nav-open') }
  }, [menuOpen])

  const solid = variant === 'solid' || pastScrollThreshold

  // ── Language toggle ───────────────────────────────────────────────
  const LangToggle = ({ mobile = false }: { mobile?: boolean }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '2px', background: 'transparent', border: '1px solid rgba(255,255,255,0.18)', padding: '3px', flexShrink: 0 }}>
      {(['hr', 'en'] as const).map(l => (
        <button key={l} onClick={() => setLang(l)}
          style={{
            padding: mobile ? '8px 16px' : '4px 10px',
            background: lang === l ? '#fff' : 'transparent',
            border: 'none', cursor: 'pointer',
            color: lang === l ? '#000' : 'rgba(255,255,255,0.5)',
            fontSize: mobile ? '0.72rem' : '0.58rem',
            fontWeight: lang === l ? 800 : 600,
            letterSpacing: '0.12em',
            fontFamily: 'var(--fm)',
            transition: 'all 0.2s',
          }}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )

  // ── Auth CTA button ───────────────────────────────────────────────
  const AuthCTA = ({ mobile = false }: { mobile?: boolean }) => {
    if (!authChecked) return <div style={{ width: mobile ? '100%' : '90px', height: mobile ? '56px' : '40px' }} />
    const href  = loggedIn ? '/training' : '/auth'
    const label = loggedIn ? t('nav.training') : t('nav.login')
    const isPrimary = !loggedIn

    return (
      // bez prefetcha: /auth i /training povlače Supabase (~64 KB) svakom posjetitelju
      <Link href={href} prefetch={false} style={{ textDecoration: 'none', width: mobile ? '100%' : 'auto' }} onClick={() => setMenuOpen(false)}>
        <button className={isPrimary ? 'nav-cta-primary' : 'nav-cta-secondary'}
          style={{
            width: mobile ? '100%' : 'auto',
            padding: mobile ? '16px' : '10px 24px',
            background: isPrimary ? '#fff' : 'transparent',
            color: isPrimary ? '#000' : '#fff',
            border: isPrimary ? '1px solid #fff' : '1px solid rgba(255,255,255,0.35)',
            cursor: 'pointer',
            fontSize: mobile ? '0.85rem' : '0.68rem',
            fontWeight: 800,
            letterSpacing: '0.18em',
            transition: 'all 0.3s',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
            fontFamily: 'var(--fm)',
          }}>
          {label}
        </button>
      </Link>
    )
  }

  // Stavka mobilnog izbornika — i je redoslijed za stagger ulaza.
  const mobileItemStyle = (i: number): React.CSSProperties => ({
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    fontSize: 'clamp(1.8rem,7vw,2.4rem)', fontFamily: 'var(--fd)', fontWeight: 700,
    letterSpacing: '0.04em', color: '#fff', textAlign: 'left',
    textDecoration: 'none', padding: '18px 0',
    borderBottom: '1px solid rgba(255,255,255,0.07)',
    opacity: menuOpen ? 1 : 0,
    transform: menuOpen ? 'translateX(0)' : 'translateX(-16px)',
    transition: `opacity 0.35s ${i * 0.06 + 0.05}s ease, transform 0.35s ${i * 0.06 + 0.05}s ease`,
  })

  return (
    <>
      {needsProbe && <NavAuthProbe onResolve={onAuthResolve} />}
      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 200,
        height: '80px',
        padding: '0 clamp(20px,5vw,60px)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: solid || menuOpen ? 'rgba(10,10,10,0.94)' : 'transparent',
        borderBottom: solid || menuOpen ? '1px solid rgba(255,255,255,0.1)' : '1px solid transparent',
        backdropFilter: solid || menuOpen ? 'blur(14px)' : 'none',
        transition: 'all 0.4s cubic-bezier(.4,0,.2,1)',
      }}>
        {/* Logo (+ najava natjecanja na naslovnici) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', zIndex: 1 }}>
          {/* Logo kao u adminu: znak (dva romba) i natpis LWL UP u Oswaldu. Znak je statičan:
              iscrtavanje je showpiece naslovnice, a navigacija se montira na svakoj stranici. */}
          <Link href="/" onClick={() => setMenuOpen(false)} className="nav-logo" aria-label="LWL UP, početna"
            style={{ textDecoration: 'none', color: '#fff' }}>
            <LogoMark static className="nav-logo-mark" />
            <b>LWL UP</b>
          </Link>
          {pathname === '/' && <MeetAnnouncement />}
        </div>

        {/* Desktop nav */}
        <div className="nav-desktop">
          {simple ? (
            <Link href="/"
              style={{ color: 'rgba(255,255,255,0.5)', textDecoration: 'none', fontSize: '0.7rem', letterSpacing: '0.2em', fontWeight: 600, transition: '0.3s', fontFamily: 'var(--fm)' }}
              onMouseEnter={e => e.currentTarget.style.color = '#fff'}
              onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.5)'}
            >← {t('nav.home')}</Link>
          ) : backLink ? (
            <Link href={backLink.href}
              style={{ color: 'rgba(255,255,255,0.5)', textDecoration: 'none', fontSize: '0.75rem', letterSpacing: '0.2em', fontWeight: 600, transition: '0.3s', fontFamily: 'var(--fm)' }}
              onMouseEnter={e => e.currentTarget.style.color = '#fff'}
              onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.5)'}
            >← {backLink.label}</Link>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '30px' }}>
              {/* HOME — dropdown sa sekcijama naslovnice */}
              <div style={{ position: 'relative' }} onMouseEnter={() => setHomeOpen(true)} onMouseLeave={() => setHomeOpen(false)}>
                <a href={pathname === '/' ? '#top' : '/'}
                  style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.7rem', letterSpacing: '0.2em', color: homeOpen ? '#fff' : 'rgba(255,255,255,0.5)', textDecoration: 'none', transition: 'color 0.3s', fontWeight: 600 }}>
                  {t('nav.home')}
                  <span style={{ display: 'inline-block', transform: homeOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.25s', fontSize: '0.6rem' }}>▾</span>
                </a>
                {/* invisible bridge so hover ne prekida dok se spušta na panel */}
                <div style={{ position: 'absolute', top: '100%', left: 0, height: '14px', width: '200px' }} />
                <div style={{ position: 'absolute', top: 'calc(100% + 12px)', left: '-14px', minWidth: '220px', background: '#121212', border: '1px solid rgba(255,255,255,0.16)', boxShadow: '0 24px 60px rgba(0,0,0,0.7)', padding: '6px', opacity: homeOpen ? 1 : 0, transform: homeOpen ? 'translateY(0)' : 'translateY(-8px)', pointerEvents: homeOpen ? 'all' : 'none', transition: 'opacity 0.22s, transform 0.22s' }}>
                  {HOME_ANCHORS.map(([label, href]) => (
                    <a key={href} href={resolveHref(href)} onClick={() => setHomeOpen(false)}
                      style={{ display: 'block', padding: '12px 14px', fontSize: '0.7rem', letterSpacing: '0.16em', color: 'rgba(255,255,255,0.65)', textDecoration: 'none', fontWeight: 700, transition: 'all 0.18s' }}
                      onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.07)'; e.currentTarget.style.color = '#fff' }}
                      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.6)' }}
                    >{label}</a>
                  ))}
                </div>
              </div>
              {/* Link (ne <a>): prijelaz bez ponovnog učitavanja cijele stranice, kao na mobitelu */}
              {PAGE_LINKS.map(([label, href]) => (
                <Link key={href} href={resolveHref(href)}
                  style={{ fontSize: '0.7rem', letterSpacing: '0.2em', color: 'rgba(255,255,255,0.5)', textDecoration: 'none', transition: 'all 0.3s', fontWeight: 600 }}
                  onMouseEnter={e => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.transform = 'translateY(-2px)' }}
                  onMouseLeave={e => { e.currentTarget.style.color = 'rgba(255,255,255,0.5)'; e.currentTarget.style.transform = 'translateY(0)' }}
                >{label}</Link>
              ))}
              <LangToggle />
              <AuthCTA />
            </div>
          )}
        </div>

        {/* Hamburger — LangToggle must be outside the <button> to avoid nested buttons */}
        <div className="nav-hamburger" style={{ display: 'flex', alignItems: 'center', gap: '10px', zIndex: 1 }}>
          <LangToggle />
          <button aria-label={menuOpen ? 'Zatvori izbornik' : 'Otvori izbornik'} onClick={() => setMenuOpen(o => !o)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#fff', padding: '8px', display: 'flex', alignItems: 'center' }}>
            {menuOpen ? <X size={24} /> : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', width: '24px' }}>
                <div style={{ height: '2px', background: '#fff', width: '100%' }} />
                <div style={{ height: '2px', background: '#fff', width: '70%' }} />
                <div style={{ height: '2px', background: '#fff', width: '100%' }} />
              </div>
            )}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      <div className="nav-mobile-menu" style={{
        position: 'fixed', top: '80px', left: 0, right: 0, bottom: 0, zIndex: 199,
        background: '#0a0a0a', display: 'flex', flexDirection: 'column',
        padding: '32px 24px 60px', overflowY: 'auto',
        opacity: menuOpen ? 1 : 0,
        transform: menuOpen ? 'translateY(0)' : 'translateY(-12px)',
        pointerEvents: menuOpen ? 'all' : 'none',
        transition: 'opacity 0.3s ease, transform 0.3s ease',
        visibility: menuOpen ? 'visible' : 'hidden',
      }}>
        <div style={{ flex: 1 }}>
          {simple ? (
            <Link href="/" onClick={() => setMenuOpen(false)} style={mobileItemStyle(0)}>
              {t('nav.home')}
              <span style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.55)' }}>→</span>
            </Link>
          ) : (
            <>
              {/* POČETNA — sekcije naslovnice su grupirane kao u desktop dropdownu,
                  samo se ovdje otvaraju tapom umjesto hoverom. */}
              <button onClick={() => setMHomeOpen(o => !o)}
                aria-expanded={mHomeOpen}
                style={{ ...mobileItemStyle(0), background: 'transparent', border: 'none',
                  borderBottom: '1px solid rgba(255,255,255,0.07)', width: '100%', cursor: 'pointer' }}>
                {t('nav.home')}
                <span style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.55)', transform: mHomeOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.25s' }}>▾</span>
              </button>
              <div style={{
                maxHeight: mHomeOpen ? '420px' : '0px', opacity: mHomeOpen ? 1 : 0, overflow: 'hidden',
                transition: 'max-height 0.35s cubic-bezier(0.16,1,0.3,1), opacity 0.28s ease',
              }}>
                <div style={{ borderLeft: '1px solid rgba(255,255,255,0.12)', margin: '4px 0 4px 3px', paddingLeft: '16px' }}>
                  {HOME_ANCHORS.map(([label, href], ai) => (
                    <a key={href} href={resolveHref(href)} onClick={() => setMenuOpen(false)}
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        fontFamily: 'var(--fm)', fontSize: '0.76rem', letterSpacing: '0.2em', fontWeight: 600,
                        color: 'rgba(255,255,255,0.6)', textDecoration: 'none', padding: '15px 0',
                        // zadnja nema crtu — inače se udvostruči s rubom sljedeće stavke
                        borderBottom: ai < HOME_ANCHORS.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}>
                      {label}
                      <span style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.55)' }}>→</span>
                    </a>
                  ))}
                </div>
              </div>

              {PAGE_LINKS.map(([label, href], i) => (
                <Link key={href} href={resolveHref(href)}
                  onClick={() => setMenuOpen(false)}
                  style={mobileItemStyle(i + 1)}>
                  {label}
                  <span style={{ fontSize: '1rem', color: 'rgba(255,255,255,0.55)' }}>→</span>
                </Link>
              ))}
            </>
          )}
        </div>

        <div style={{
          marginTop: '40px', display: 'flex', flexDirection: 'column', gap: '10px',
          opacity: menuOpen ? 1 : 0, transform: menuOpen ? 'none' : 'translateY(12px)',
          transition: `opacity 0.35s ${(PAGE_LINKS.length + 1) * 0.06 + 0.1}s, transform 0.35s ${(PAGE_LINKS.length + 1) * 0.06 + 0.1}s`,
        }}>
          {/* Auth CTA — main mobile action */}
          <AuthCTA mobile />

          {/* JOIN only when not logged in */}
          {authChecked && !loggedIn && (
            <Link href="/survey" onClick={() => setMenuOpen(false)} style={{ textDecoration: 'none' }}>
              <button style={{
                width: '100%', padding: '16px', background: 'transparent', color: '#fff',
                border: '1px solid rgba(255,255,255,0.18)', fontSize: '0.85rem', fontWeight: 800,
                letterSpacing: '0.25em', cursor: 'pointer', fontFamily: 'var(--fm)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
              }}>
                {t('nav.join')} <ArrowRight size={14} strokeWidth={3} />
              </button>
            </Link>
          )}

          {backLink && (
            <Link href={backLink.href} onClick={() => setMenuOpen(false)}
              style={{ display: 'flex', justifyContent: 'center', marginTop: '8px', color: 'rgba(255,255,255,0.55)', textDecoration: 'none', fontSize: '0.72rem', letterSpacing: '0.2em' }}>
              ← {backLink.label}
            </Link>
          )}

          <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.6rem', letterSpacing: '0.3em', color: 'rgba(255,255,255,0.55)', fontFamily: 'var(--fm)' }}>LWL UP @ 2026</span>
            <span style={{ fontSize: '0.6rem', letterSpacing: '0.25em', color: 'rgba(255,255,255,0.55)', fontFamily: 'var(--fm)' }}>{t('nav.rights')}</span>
          </div>
        </div>
      </div>

      <style>{`
        .nav-logo { display:flex; align-items:center; gap:12px; }
        .nav-logo-mark { flex-shrink:0; width:32px; height:auto; }
        .nav-logo b { font-family:var(--fd); font-size:23px; font-weight:700; letter-spacing:0.02em; line-height:1; text-transform:uppercase; white-space:nowrap; color:#fff; }
        .nav-cta-primary:hover  { background:var(--s-accent, #9b5cff) !important; color:#fff !important; border-color:var(--s-accent, #9b5cff) !important; }
        .nav-cta-secondary:hover { background:rgba(255,255,255,0.08) !important; border-color:rgba(255,255,255,0.6) !important; }
        /* puni izbornik (logo + stavke + jezik + prijava) treba ~970 px; ispod toga gumb Prijava bježi preko ruba */
        @media (min-width: 1024px) { .nav-desktop { display:flex !important; } .nav-hamburger { display:none !important; } }
        @media (max-width: 1023px) { .nav-desktop { display:none !important; } .nav-hamburger { display:flex !important; } }
        @media (max-width: 768px) { nav { padding:0 20px !important; height:64px !important; } .nav-mobile-menu { top:64px !important; } .nav-logo { gap:10px; } .nav-logo-mark { width:26px !important; } .nav-logo b { font-size:19px; } }
        :root.is-native nav { top: 0 !important; height: calc(56px + env(safe-area-inset-top)) !important; padding-top: env(safe-area-inset-top) !important; background: #0a0a0a !important; backdrop-filter: none !important; }
        :root.is-native .nav-mobile-menu { top: calc(56px + env(safe-area-inset-top)) !important; }
        :root.is-native .nav-logo-mark { width: 24px !important; }
        :root.is-native .nav-logo b { font-size: 18px; }
      `}</style>
    </>
  )
}
