'use client'
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, ArrowUp, ArrowDown, ArrowUpRight, RotateCw } from 'lucide-react'
import Navbar from '@/app/components/Navbar'
import Footer from '@/app/components/Footer'
import BigThree from '@/app/components/big_three'
import LogoMark from '@/app/components/home/LogoMark'
import Gallery, { type GallerySlide } from '@/app/components/home/Gallery'
import InstagramPhone from '@/app/components/home/InstagramPhone'
import { HOME_PHOTO_POOL, HOME_PHOTO_COUNT } from '@/lib/galleries'
import { LEGAL } from '@/lib/legal'
import StarSky from '@/app/components/site/StarSky'
import { useReveal } from '@/app/components/site/use-reveal'
import { Num } from '@/components/ui/num'
import { useLanguage } from '@/context/LanguageContext'
import { FAQ, type Faq } from '@/lib/faq'
import { animate } from 'motion/mini'
import { OFFER } from '@/lib/coaching'
import '@/app/site.css'

/*
 * Naslovnica. Redoslijed sekcija:
 *   hero (znak logotipa + prikaz treninga) → 01 tko smo mi (+ 3D galerija, brojke)
 *   → 02 tko te vodi → 03 powerlifting i Big Three → 04 kategorije
 *   → 05 što dobivaš → 06 kako do nas → 07 česta pitanja → poziv na akciju (#pridruzi) → podnožje.
 * Id-jevi sekcija (#club, #coach, #info, #kategorije, #system, #faq) su isti
 * kao prije, jer na njih vode izbornik, podnožje i vanjske poveznice.
 */

// Galerija "Tko smo mi": nasumične fotografije s natjecanja (izbor je u lib/galleries.ts).
// Citati su za sada maknuti (vidi povijest u gitu).
function pickPhotos(): GallerySlide[] {
  const a = [...HOME_PHOTO_POOL]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, HOME_PHOTO_COUNT).map(ph => ({ src: ph.src, alt: ph.alt }))
}

const WEIGHT = {
  men:   ['-59', '-66', '-74', '-83', '-93', '-105', '-120', '+120'],
  women: ['-47', '-52', '-57', '-63', '-69', '-76', '-84', '+84'],
}

type Leader = { first: string; last: string; nickname: string | null; img: string; pos: string; role: string; bio: string; achievements: string[] }

function Eyebrow({ idx, children }: { idx: string; children: ReactNode }) {
  return <div className="s-eyebrow"><span className="s-idx">{idx}</span><span className="s-sep" />{children}</div>
}

function ScrollToTop() {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const fn = () => setVisible(window.scrollY > 600)
    fn()
    window.addEventListener('scroll', fn, { passive: true })
    return () => window.removeEventListener('scroll', fn)
  }, [])
  return (
    <button type="button" aria-label="Natrag na vrh" className={'scroll-to-top-btn s-top' + (visible ? ' on' : '')}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
      <ArrowUp size={18} strokeWidth={2.2} />
    </button>
  )
}

/** Kartica trenera koja se okreće na klik: sprijeda fotografija i ime, straga opis i uspjesi. */
function LeaderCard({ l, i, hint, back }: { l: Leader; i: number; hint: string; back: string }) {
  const rv = useReveal()
  const [flipped, setFlipped] = useState(false)
  return (
    <div ref={rv.ref} className={'ld ' + rv.cls} style={{ '--d': `${i * 110}ms` } as CSSProperties}>
      <button type="button" className="ld-btn" onClick={() => setFlipped(f => !f)} aria-pressed={flipped}
        aria-label={`${l.first} ${l.last}: ${flipped ? back : hint}`}>
        <span className={'ld-inner' + (flipped ? ' is-flipped' : '')}>

          {/* ── sprijeda: fotografija, ime, uputa ── */}
          <span className="ld-face ld-front" aria-hidden={flipped}>
            <Image src={l.img} alt={`${l.first} ${l.last}`} fill quality={75} sizes="(max-width: 860px) 100vw, 50vw" style={{ objectFit: 'cover', objectPosition: l.pos }} />
            <span className="ld-shade" />
            <span className="ld-idx">0{i + 1}</span>
            <span className="ld-front-body">
              <span className="s-label ld-role">{l.role}</span>
              <span className="ld-name">{l.first} <span>{l.last}</span></span>
              {l.nickname && <span className="ld-nick">„{l.nickname}“</span>}
              <span className="ld-hint"><RotateCw size={12} strokeWidth={2.4} /> {hint}</span>
            </span>
          </span>

          {/* ── straga: opis i uspjesi ── */}
          <span className="ld-face ld-back" aria-hidden={!flipped}>
            <span className="ld-ghost" aria-hidden>0{i + 1}</span>
            <span className="ld-back-body">
              <span className="s-label">{l.role}</span>
              <span className="ld-name ld-name--sm">{l.first} <span>{l.last}</span></span>
              <span className="ld-bio">{l.bio}</span>
              <span className="ld-ach">
                {l.achievements.map((a, k) => <span key={k} className="ld-ach-i">{a}</span>)}
              </span>
            </span>
            <span className="ld-hint ld-hint--back"><RotateCw size={12} strokeWidth={2.4} style={{ transform: 'scaleX(-1)' }} /> {back}</span>
          </span>

        </span>
      </button>
    </div>
  )
}

/**
 * Pitanje koje se glatko otvara. Ostaje nativni <details> (radi bez JS-a, a
 * odgovor je u HTML-u i kad je zatvoren, za tražilice); JS samo animira visinu
 * (motion). Uz prefers-reduced-motion i način za slabije uređaje: obično otvaranje.
 */
function FaqItem({ f, i }: { f: Faq; i: number }) {
  const ref = useRef<HTMLDetailsElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const ctl = useRef<{ stop: () => void } | null>(null)
  const tok = useRef(0)
  const onToggle = (e: MouseEvent) => {
    const d = ref.current, b = body.current
    if (!d || !b) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-perf')) return
    e.preventDefault()
    ctl.current?.stop()
    const my = ++tok.current
    const done = () => { if (tok.current !== my) return; b.style.height = ''; b.style.opacity = ''; d.classList.remove('is-closing') }
    if (!d.open || d.classList.contains('is-closing')) {
      const from = d.open ? b.offsetHeight : 0
      d.classList.remove('is-closing')
      d.open = true
      const to = b.scrollHeight
      const a = animate(b, { height: [from, to], opacity: [from ? Number(getComputedStyle(b).opacity) : 0, 1] }, { duration: 0.55, ease: [0.16, 1, 0.3, 1] })
      animate(b.firstElementChild as HTMLElement, { transform: ['translateY(10px)', 'none'] }, { duration: 0.55, ease: [0.16, 1, 0.3, 1] })
      ctl.current = a
      a.then(done)
    } else {
      d.classList.add('is-closing')
      const a = animate(b, { height: [b.offsetHeight, 0], opacity: [1, 0] }, { duration: 0.34, ease: [0.4, 0, 0.2, 1] })
      ctl.current = a
      a.then(() => { if (tok.current !== my) return; d.open = false; done() })
    }
  }
  return (
    <details ref={ref} className="faq-item">
      <summary onClick={onToggle}>
        <span className="faq-n">{String(i + 1).padStart(2, '0')}</span>
        <span className="faq-q">{f.q}</span>
        <span className="faq-plus" aria-hidden />
      </summary>
      <div ref={body} className="faq-body"><p className="faq-a">{f.a}</p></div>
    </details>
  )
}

export default function Landing() {
  const { t, lang } = useLanguage()
  // pozadina hera se pali kad se znak iscrta
  const [lit, setLit] = useState(false)
  const L = lang === 'en' ? 'en' : 'hr'
  const offer = OFFER[L]
  // izbor tek u pregledniku: stranica je statična, a nasumičan izbor na serveru ne bi se
  // poklopio s onim u pregledniku (greška hidracije). Galerija do tada drži svoje mjesto.
  const [gallery, setGallery] = useState<GallerySlide[]>([])
  useEffect(() => { setGallery(pickPhotos()) }, [])

  const who = useReveal()
  const stats = useReveal()
  const leadHead = useReveal()
  const catsHead = useReveal()
  const cats = useReveal()
  const offerRv = useReveal()
  const reachRv = useReveal()
  const faqRv = useReveal()
  const ctaRv = useReveal()

  const STATS = [
    { n: 20, suffix: '+', label: t('home.stats.lifters') },
    { n: 12, suffix: '',  label: t('home.stats.records') },
    { n: 6,  suffix: '',  label: t('home.stats.european') },
    { n: 2026, suffix: '', label: t('home.stats.founded'), plain: true },
  ]
  const LEADERS: Leader[] = [
    { first: 'WALTER', last: 'SMAJLOVIĆ', nickname: 'Gica', img: '/slike/walter-s-2026.jpg', pos: '50% 18%',
      role: t('home.f.role0'), bio: t('home.f.bio0'),
      achievements: [t('home.f.ach0.0'), t('home.f.ach0.1'), t('home.f.ach0.2'), t('home.f.ach0.3')] },
    { first: 'LUKA', last: 'GREŽINA', nickname: null, img: '/slike/luka-g.jpg', pos: '54% 30%',
      role: t('home.f.role1'), bio: t('home.f.bio1'),
      achievements: [t('home.f.ach1.0'), t('home.f.ach1.1'), t('home.f.ach1.2'), t('home.f.ach1.3')] },
  ]
  const AGE_CATS = [
    { key: 'home.cat.cadets'  as const, age: '14–18' },
    { key: 'home.cat.juniors' as const, age: '19–23' },
    { key: 'home.cat.open'    as const, age: '24–39' },
    { key: 'home.cat.m1'      as const, age: '40–49' },
    { key: 'home.cat.m2'      as const, age: '50–59' },
    { key: 'home.cat.m3plus'  as const, age: '60+' },
  ]
  const ctaWords = t('home.cta.title').trim().split(/\s+/)

  return (
    <div className="s-page home">
      <noscript><style>{'.s-rv{opacity:1!important;transform:none!important}.lm .lm-path{stroke-dashoffset:0!important}.hero-bg,.hero-sky{opacity:1!important}'}</style></noscript>
      <Navbar variant="transparent" />
      <main>
      <ScrollToTop />

      {/* ══ HERO ══════════════════════════════════════════════════ */}
      <section id="top" className={'hero' + (lit ? ' hero--lit' : '')}>
        <div className="hero-bg" aria-hidden />
        <StarSky className="hero-sky" startDelay={2600} />
        <div className="s-wrap hero-in">
          <div className="hero-copy">
            <div className="s-eyebrow hero-up" style={{ '--d': '0ms' } as CSSProperties}>{t('home.hero.eyebrow')}</div>
            {/* Razmaci između redaka: tekst h1 za tražilice ostaje "LWL UP YOUR GAME" */}
            <h1 className="s-h1 hero-title">
              <span className="ht"><span className="s-outline" style={{ '--i': 0 } as CSSProperties}>LWL UP</span></span>{' '}
              <span className="ht"><span style={{ '--i': 1 } as CSSProperties}>YOUR</span></span>{' '}
              <span className="ht"><span style={{ '--i': 2 } as CSSProperties}>GAME</span></span>
            </h1>
            <div className="hero-btns hero-up" style={{ '--d': '420ms' } as CSSProperties}>
              <Link href="/survey" className="s-btn">{t('home.hero.survey')} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></Link>
              <Link href="/training" prefetch={false} className="s-btn s-btn--ghost">{t('home.hero.training')} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></Link>
            </div>
          </div>

          <div className="hero-stage">
            <span className="hero-light" aria-hidden />
            <div className="hero-est hero-up" style={{ '--d': '1200ms' } as CSSProperties}>
              <span>EST.</span>
              <b>2026</b>
            </div>
            <LogoMark className="hero-mark" glow onDrawn={() => setLit(true)} />
          </div>
        </div>

        <div className="s-wrap hero-foot">
          <a href="#club" className="hero-scroll">
            <span>{t('home.hero.scroll')}</span>
            <i aria-hidden />
          </a>
        </div>
      </section>

      {/* ══ 01 TKO SMO MI ═════════════════════════════════════════ */}
      <section id="club" className="s-section s-section--rule">
        <div className="s-wrap">
          <div ref={who.ref} className={'who ' + who.cls}>
            <div>
              <Eyebrow idx="01">{t('home.who.eyebrow')}</Eyebrow>
              <h2 className="s-h2">{t('home.about.title1')}<br /><span className="s-dimword">{t('home.about.title2')}</span></h2>
              <p className="s-body who-intro">{t('home.hero.desc')}</p>
            </div>
            <div>
              <p className="s-lead">{t('home.about.desc')}</p>
              <div className="who-points">
                {([['home.about.community.title', 'home.about.community.desc'], ['home.about.expertise.title', 'home.about.expertise.desc']] as const).map(([tk, dk]) => (
                  <div key={tk}>
                    <div className="who-pt">{t(tk)}</div>
                    <p className="s-body">{t(dk)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="who-gallery">
            <Gallery slides={gallery} autoplay={5000} labels={{ prev: t('home.gallery.prev'), next: t('home.gallery.next'), hint: t('home.gallery.hint'), of: t('home.gallery.of') }} />
            <Link href="/competitions" className="who-gal-link">{t('home.gallery.all')} <ArrowRight size={14} strokeWidth={2.4} /></Link>
          </div>

          <div ref={stats.ref} className={'stats ' + stats.cls}>
            {STATS.map((s, i) => (
              <div key={i} className="stat">
                <div className="stat-n s-num">
                  <Num value={s.plain || stats.inView ? s.n : 0} />{s.suffix}
                </div>
                <div className="stat-l">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ 02 TKO TE VODI ════════════════════════════════════════ */}
      <section id="coach" className="s-section s-section--alt s-section--rule">
        <div className="s-wrap">
          <div ref={leadHead.ref} className={'s-head ' + leadHead.cls}>
            <div>
              <Eyebrow idx="02">{t('home.lead.eyebrow')}</Eyebrow>
              <h2 className="s-h2">{t('home.founders.title')}</h2>
            </div>
            <div className="ld-headr">
              <p className="s-lead" style={{ maxWidth: '44ch' }}>{t('home.founders.desc')}</p>
              <Link href="/treneri" className="s-link">{t('home.lead.all')} <ArrowRight size={14} strokeWidth={2.4} /></Link>
            </div>
          </div>
          <div className="ld-grid">
            {LEADERS.map((l, i) => <LeaderCard key={l.last} l={l} i={i} hint={t('home.f.fliphint')} back={t('home.f.flipback')} />)}
          </div>
        </div>
      </section>

      {/* ══ 03 POWERLIFTING + BIG THREE ═══════════════════════════ */}
      <BigThree index="03" />

      {/* ══ 04 KATEGORIJE ═════════════════════════════════════════ */}
      <section id="kategorije" className="s-section s-section--rule">
        <div className="s-wrap">
          <div ref={catsHead.ref} className={'s-head ' + catsHead.cls}>
            <div>
              <Eyebrow idx="04">{t('home.cats.eyebrow')}</Eyebrow>
              <h2 className="s-h2">{t('home.cats.title1')}<br /><span className="s-dimword">{t('home.cats.title2')}</span></h2>
            </div>
            <p className="s-lead" style={{ maxWidth: '40ch' }}>{t('home.cats.desc')}</p>
          </div>

          <div ref={cats.ref} className={cats.cls}>
            <div className="cat-label"><span>{t('home.cats.age')}</span><i /></div>
            <div className="ages s-grid-lines">
              {AGE_CATS.map((c, i) => (
                <div key={c.key} className="age">
                  <span className="age-i">{String(i + 1).padStart(2, '0')}</span>
                  <span className="age-n">{t(c.key)}</span>
                  <span className="age-y s-num">{c.age}</span>
                  <span className="age-u">{t('home.cats.years')}</span>
                </div>
              ))}
            </div>

            <div className="cat-label" style={{ marginTop: 'clamp(26px, 4.4vh, 56px)' }}><span>{t('home.cats.weight')}</span><i /></div>
            <div className="weights">
              {([['men', t('home.cats.men')], ['women', t('home.cats.women')]] as const).map(([k, label]) => (
                <div key={k} className="wt s-card">
                  <div className="wt-h"><span>{label}</span><span className="wt-c">{WEIGHT[k].length}</span></div>
                  <div className="wt-g">
                    {WEIGHT[k].map(kg => (
                      <div key={kg} className="wt-cell"><span className="s-num">{kg}</span><small>kg</small></div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="cat-note"><i />{t('home.cats.note')}</div>
          </div>
        </div>
      </section>

      {/* ══ 05 ŠTO DOBIVAŠ ════════════════════════════════════════ */}
      <section id="system" className="s-section s-section--alt s-section--rule">
        <div className="s-wrap">
          <div className="s-head">
            <div>
              <Eyebrow idx="05">{offer.eyebrow}</Eyebrow>
              <h2 className="s-h2">{offer.title}</h2>
            </div>
          </div>
          <div ref={offerRv.ref} className="offer">
            {([['coaching', offer.coaching, '/treneri'], ['club', offer.club, '/survey']] as const).map(([key, o, href], ci) => (
              <div key={key} className={'of ' + (key === 'coaching' ? 'of--light ' : 's-card ') + offerRv.cls} style={{ '--d': `${ci * 120}ms` } as CSSProperties}>
                <div className="of-label">{o.label}</div>
                <h3 className="of-title">{o.title}</h3>
                <ol className="of-list">
                  {o.items.map((it, i) => (
                    <li key={i}>
                      <span className="of-n">{String(i + 1).padStart(2, '0')}</span>
                      <div>
                        <div className="of-it">{it.title}</div>
                        <p className="of-d">{it.desc}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <Link href={href} className={key === 'coaching' ? 's-btn s-btn--ink' : 's-btn'}>
                  {o.cta} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ 06 KAKO DO NAS — Instagram (mobitel) ili upitnik (vodi na "Ostavi svoj trag") ══ */}
      <section id="kako-do-nas" className="s-section s-section--alt s-section--rule">
        <div ref={reachRv.ref} className={'s-wrap ' + reachRv.cls}>
          <div className="s-head">
            <div>
              <Eyebrow idx="06">{t('home.reach.eyebrow')}</Eyebrow>
              <h2 className="s-h2">{t('home.reach.title1')}<br /><span className="s-dimword">{t('home.reach.title2')}</span></h2>
            </div>
            <p>{t('home.reach.desc')}</p>
          </div>

          <div className="reach">
            <a href={LEGAL.instagram} target="_blank" rel="noopener noreferrer" className="reach-card reach-ig s-card">
              <InstagramPhone labels={{ posts: t('home.reach.ig.posts'), followers: t('home.reach.ig.followers'), following: t('home.reach.ig.following'), follow: t('home.reach.ig.follow'), message: t('home.reach.ig.message') }} />
              <div className="reach-txt">
                <span className="s-label">01 · {t('home.reach.ig.label')}</span>
                <h3 className="s-h3">{t('home.reach.ig.title')}</h3>
                <p className="s-body">{t('home.reach.ig.desc')}</p>
                <span className="s-btn reach-btn">{LEGAL.instagramHandle} <ArrowUpRight className="s-arrow" size={16} strokeWidth={2.4} /></span>
              </div>
            </a>

            <a href="#pridruzi" className="reach-card reach-survey s-card">
              <div className="reach-txt">
                <span className="s-label">02 · {t('home.reach.survey.label')}</span>
                <h3 className="s-h3">{t('home.reach.survey.title')}</h3>
                <p className="s-body">{t('home.reach.survey.desc')}</p>
                <ol className="reach-steps">
                  {(['home.reach.s1', 'home.reach.s2', 'home.reach.s3', 'home.reach.s4'] as const).map((k, i) => (
                    <li key={k}><span className="reach-step-n">{String(i + 1).padStart(2, '0')}</span>{t(k)}</li>
                  ))}
                </ol>
                <span className="s-btn s-btn--ghost reach-btn">{t('home.reach.survey.btn')} <ArrowDown className="s-arrow reach-down" size={16} strokeWidth={2.4} /></span>
              </div>
            </a>
          </div>
        </div>
      </section>

      {/* ══ 07 ČESTA PITANJA — isti tekst ide u FAQPage JSON-LD (src/lib/faq.ts) ══
          <details> je nativan: radi bez JS-a i tipkovnicom, a odgovori su u HTML-u
          i kad su zatvoreni, pa ih tražilice i AI pretraživači čitaju. */}
      <section id="faq" className="s-section s-section--rule">
        <div ref={faqRv.ref} className={'s-wrap faq ' + faqRv.cls}>
          <div>
            <Eyebrow idx="07">{t('home.faq.eyebrow')}</Eyebrow>
            <h2 className="s-h2">{t('home.faq.title')}</h2>
          </div>
          <div>
            {(FAQ[L] ?? FAQ.hr).map((f, i) => <FaqItem key={`${L}-${i}`} f={f} i={i} />)}
          </div>
        </div>
      </section>

      {/* ══ POZIV NA AKCIJU ═══════════════════════════════════════ */}
      {/* id: na njega vodi kartica upitnika u "Kako do nas" */}
      <section id="pridruzi" className="cta s-section">
        <LogoMark className="cta-mark" static />
        <div ref={ctaRv.ref} className={'s-wrap cta-in ' + ctaRv.cls}>
          <div className="s-eyebrow">{t('home.cta.eyebrow')}</div>
          {/* Uvijek dva retka: zadnja riječ ide u drugi red ("OSTAVI SVOJ / TRAG") */}
          <h2 className="cta-title">
            {ctaWords.length < 2 ? t('home.cta.title') : <>{ctaWords.slice(0, -1).join(' ')}<br /><span className="s-outline">{ctaWords[ctaWords.length - 1]}</span></>}
          </h2>
          <p className="s-lead cta-sub">{t('home.cta.sub')}</p>
          <div className="hero-btns cta-btns">
            <Link href="/survey" className="s-btn">{t('home.hero.survey')} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></Link>
            <Link href="/team" className="s-btn s-btn--ghost">{t('nav.team')} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></Link>
          </div>
        </div>
      </section>

      </main>
      <Footer />

      <style>{`
        /* ══ HERO ═════════════════════════════════════════════════ */
        .hero { position: relative; min-height: 100svh; display: flex; flex-direction: column; padding: 104px var(--s-pad-x) 0; overflow: hidden; }
        /* Pozadina: meko ljubičasto svjetlo s desne strane (iza znaka), tamna
           vinjeta na rubovima i fino zrno. Statično, bez linija. */
        .hero-bg { position: absolute; inset: 0; pointer-events: none; z-index: 0;
          background:
            radial-gradient(ellipse 55% 65% at 74% 46%, rgba(155,92,255,0.16), transparent 70%),
            radial-gradient(ellipse 40% 45% at 12% 88%, rgba(255,255,255,0.035), transparent 70%),
            radial-gradient(ellipse 120% 90% at 50% 40%, transparent 55%, rgba(0,0,0,0.6) 100%);
        }
        .hero-bg::after { content: ''; position: absolute; inset: 0; opacity: 0.07; mix-blend-mode: overlay;
          background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
        }
        html[data-perf] .hero-bg::after { display: none; }
        /* nebo: zvijezde i padalice (StarSky); prema dnu se gasi u sljedeću sekciju */
        .hero-sky { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; pointer-events: none; display: block;
          -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 68%, transparent 100%); mask-image: linear-gradient(to bottom, #000 0%, #000 68%, transparent 100%);
          opacity: 0; transition: opacity 2.4s ease 0.25s; }
        /* Pozadina i nebo se pale tek kad je znak iscrtan (LogoMark onDrawn): prvo svjetlo, pa zvijezde */
        .hero-bg { opacity: 0; transition: opacity 1.6s ease; }
        .hero--lit .hero-bg, .hero--lit .hero-sky { opacity: 1; }
        .hero-in { flex: 1; width: 100%; display: grid; grid-template-columns: minmax(0, 1.04fr) minmax(0, 0.96fr); gap: clamp(24px, 4vw, 64px); align-items: center; padding: clamp(16px, 4vh, 48px) 0; }
        .hero-copy { position: relative; z-index: 2; }
        /* tekst malo iznad optičke sredine, da gumbi ne sjede na dnu ekrana */
        @media (min-width: 961px) { .hero-copy { margin-top: calc(clamp(40px, 9vh, 110px) * -1); } }
        .hero-title { margin: 6px 0 clamp(22px, 3vw, 34px); font-size: clamp(3.8rem, 10.6vw, 10.4rem); line-height: 1; }
        .hero-title .s-outline { -webkit-text-stroke-width: 2.5px; }
        .ht { display: block; overflow: hidden; padding: 0.04em 0.02em 0.02em; margin: -0.04em -0.02em 0; }
        .ht > span { display: inline-block; animation: htUp 1.05s var(--s-ease) both; animation-delay: calc(var(--i) * 95ms + 120ms); }
        .hero-btns { display: flex; flex-wrap: wrap; gap: 12px; margin-top: clamp(26px, 3.4vw, 40px); }
        .hero-copy .hero-btns { margin-top: clamp(8px, 1.4vw, 18px); }
        .hero-up { animation: heroUp 0.95s var(--s-ease) both; animation-delay: var(--d, 0ms); }
        @keyframes htUp { from { transform: translateY(105%); } to { transform: none; } }
        @keyframes heroUp { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }

        /* Znak logotipa sa sjajem je glavni motiv hera (desno; na mobitelu ispod teksta). */
        .hero-stage { position: relative; width: 100%; max-width: 620px; justify-self: end; display: flex; align-items: center; justify-content: center; aspect-ratio: 1 / 0.98; }
        .hero-mark { position: relative; z-index: 1; width: 88%; height: auto; }

        .hero-foot { width: 100%; display: flex; justify-content: center; padding: 14px 0 26px; font-size: 0.62rem; font-weight: 700; letter-spacing: 0.3em; color: var(--s-mute); position: relative; z-index: 2; }
        .hero-scroll { display: flex; flex-direction: column; align-items: center; gap: 10px; color: #fff; text-decoration: none; padding: 0 12px; }
        .hero-scroll i { position: relative; width: 1px; height: 38px; background: rgba(255,255,255,0.18); overflow: hidden; }
        .hero-scroll i::after { content: ''; position: absolute; left: 0; top: 0; width: 1px; height: 14px; background: var(--s-accent); animation: scrollRun 2s cubic-bezier(0.65,0,0.35,1) infinite; }
        @keyframes scrollRun { 0% { transform: translateY(-14px); } 100% { transform: translateY(38px); } }

        /* oznaka godine osnivanja uz znak + ambijentalno svjetlo iza znaka */
        .hero-est { position: absolute; top: 4%; left: 0; z-index: 3; display: flex; flex-direction: column; gap: 4px; padding-left: 12px; border-left: 2px solid var(--s-accent); }
        .hero-est span { font-size: 0.58rem; font-weight: 800; letter-spacing: 0.3em; color: var(--s-mute); }
        .hero-est b { font-family: var(--fd); font-weight: 700; font-size: clamp(1.6rem, 2.4vw, 2.2rem); line-height: 1; color: #fff; letter-spacing: 0.02em; }
        .hero-light { position: absolute; z-index: 0; left: 50%; top: 50%; width: 120%; aspect-ratio: 1; transform: translate(-50%, -50%); background: radial-gradient(closest-side, rgba(155,92,255,0.18), rgba(155,92,255,0.05) 55%, transparent 75%); pointer-events: none; }

        @media (max-width: 960px) {
          .hero { min-height: 0; padding-top: 96px; }
          .hero-in { grid-template-columns: minmax(0, 1fr); gap: 20px; padding-top: 12px; }
          .hero-stage { justify-self: stretch; max-width: 520px; margin: 0 auto; }
          .hero-mark { width: 84%; }
          .hero-foot { margin-top: 28px; }
          .hero-est { top: 2%; }
        }
        @media (max-width: 768px) {
          .hero { padding: 88px 20px 0 !important; }
          .hero-title { font-size: clamp(3.6rem, 19vw, 5.6rem); }
          .hero-btns .s-btn { flex: 1 1 100%; }
        }

        /* ══ 01 TKO SMO MI ════════════════════════════════════════ */
        .who { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: clamp(28px, 6vw, 96px); align-items: start; }
        .who-intro { margin: clamp(20px, 3vh, 32px) 0 0; max-width: 42ch; padding-left: 16px; border-left: 2px solid var(--s-accent); color: var(--s-dim); }
        .who-points { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: clamp(22px, 3.4vh, 36px); }
        .who-points > div { padding-top: 18px; border-top: 1px solid var(--s-line-2); }
        .who-pt { font-family: var(--fd); font-size: 1.15rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.02em; margin-bottom: 8px; }
        .who-gallery { margin-top: clamp(32px, 5.5vh, 72px); }
        .who-gal-link { display: flex; align-items: center; justify-content: center; gap: 10px; width: fit-content; margin: clamp(18px, 3vh, 28px) auto 0;
          font-size: 0.68rem; font-weight: 800; letter-spacing: 0.24em; color: var(--s-dim); text-decoration: none; padding-bottom: 4px; border-bottom: 1px solid var(--s-line-2); transition: color 0.25s, border-color 0.25s; }
        .who-gal-link:hover { color: #fff; border-bottom-color: var(--s-accent); }
        .who-gal-link svg { transition: transform 0.35s var(--s-ease); }
        .who-gal-link:hover svg { transform: translateX(4px); }

        /* ══ 06 KAKO DO NAS ══════════════════════════════════════
           Dvije kartice-poveznice: lijevo Instagram s mobitelom, desno upitnik.
           Gumb u kartici reagira na hover cijele kartice (cijela kartica je poveznica). */
        .reach { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: clamp(12px, 1.6vw, 20px); margin-top: clamp(28px, 5vh, 56px); }
        .reach-card { position: relative; display: flex; text-decoration: none; color: inherit; overflow: hidden; transition: border-color 0.3s, transform 0.4s var(--s-ease); }
        .reach-card:hover { border-color: var(--s-line-2); transform: translateY(-3px); }
        .reach-card:hover .reach-btn { color: #fff; border-color: var(--s-accent); }
        .reach-card:hover .reach-btn::before { transform: scaleY(1); }
        .reach-card.reach-survey:hover .reach-btn { color: #000; border-color: #fff; }
        .reach-card:hover .reach-btn .s-arrow { transform: translateX(4px); }
        .reach-card:hover .reach-btn .reach-down { transform: translateY(3px); }
        .reach-txt { display: flex; flex-direction: column; align-items: flex-start; gap: 14px; padding: clamp(24px, 3vw, 40px); min-width: 0; }
        .reach-txt .s-body { max-width: 46ch; }
        .reach-btn { margin-top: auto; }
        .reach-ig { align-items: stretch; }
        .reach-ig .reach-txt { justify-content: center; }
        .reach-survey .reach-txt { width: 100%; }
        .reach-steps { list-style: none; margin: 4px 0 8px; padding: 0; width: 100%; border-top: 1px solid var(--s-line); }
        .reach-steps li { display: flex; align-items: center; gap: 14px; padding: 12px 0; border-bottom: 1px solid var(--s-line); font-size: 0.9rem; color: var(--s-dim); }
        .reach-step-n { font-family: var(--fd); font-weight: 700; font-size: 0.82rem; color: var(--s-mute); min-width: 22px; }

        /* mobitel: fizički predmet, pa jedini zaobljeni oblik na stranici */
        .ig-phone { position: relative; flex-shrink: 0; align-self: center; width: clamp(190px, 19vw, 250px); aspect-ratio: 9 / 19; margin: clamp(22px, 3vw, 36px) 0 clamp(22px, 3vw, 36px) clamp(22px, 3vw, 40px);
          padding: 9px; border-radius: 38px; background: linear-gradient(160deg, #2a2a2a, #0c0c0c 40%, #050505); border: 1px solid var(--s-line-2);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.12), 0 30px 60px -24px rgba(0,0,0,0.95), 0 0 0 1px rgba(0,0,0,0.6); }
        .ig-phone::before { content: ''; position: absolute; top: 17px; left: 50%; transform: translateX(-50%); width: 64px; height: 18px; border-radius: 999px; background: #000; z-index: 2; }
        .ig-screen { position: relative; width: 100%; height: 100%; border-radius: 30px; overflow: hidden; background: #000; }
        .ig-prof { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 36px 10px 10px; gap: 8px; font-family: var(--fm); color: #fff; }
        .ig-bar { display: grid; grid-template-columns: 14px 1fr 14px; align-items: center; text-align: center; font-size: 0.66rem; }
        .ig-bar b { font-weight: 700; }
        .ig-head { display: flex; align-items: center; gap: 10px; }
        .ig-av { width: 48px; height: 48px; flex-shrink: 0; border-radius: 50%; display: grid; place-items: center; background: #111; box-shadow: 0 0 0 1px var(--s-line-3); overflow: hidden; }
        .ig-av img { width: 32px; height: auto; }
        .ig-stats { flex: 1; min-width: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); text-align: center; }
        .ig-stats span { display: flex; flex-direction: column; font-size: 0.5rem; color: rgba(255,255,255,0.72); }
        .ig-stats b { font-size: 0.7rem; font-weight: 700; color: #fff; font-variant-numeric: tabular-nums; }
        .ig-bio { display: flex; flex-direction: column; gap: 1px; font-size: 0.54rem; line-height: 1.35; color: rgba(255,255,255,0.86); }
        .ig-bio b { font-size: 0.6rem; font-weight: 700; color: #fff; }
        .ig-cat { color: rgba(255,255,255,0.5); }
        .ig-link { display: inline-flex; align-items: center; gap: 3px; font-weight: 700; color: #e0f1ff; }
        .ig-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
        .ig-btns span { text-align: center; padding: 5px 0; font-size: 0.56rem; font-weight: 700; border-radius: 6px; background: #262626; }
        .ig-btns .ig-follow { background: #fff; color: #000; }
        .ig-gtab { display: flex; justify-content: center; padding: 5px 0 4px; margin: 2px -10px -6px; border-bottom: 1px solid #fff; }
        .ig-grid { flex: 1 1 0; min-height: 0; overflow: hidden; display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: max-content; align-content: start; gap: 2px; margin: 0 -10px; }
        .ig-cell { position: relative; aspect-ratio: 3 / 4; background: #111; overflow: hidden; }
        .ig-tabs { margin: auto -10px -10px; padding: 10px 14px 14px; display: flex; justify-content: space-between; color: #fff; border-top: 1px solid rgba(255,255,255,0.12); background: #000; }

        @media (max-width: 1024px) {
          .reach { grid-template-columns: minmax(0, 1fr); }
        }
        @media (max-width: 640px) {
          .reach-ig { flex-direction: column; }
          .ig-phone { width: min(210px, 58vw); margin: 28px auto 0; }
          .reach-ig .reach-txt { padding-top: 22px; }
        }
        .stats { margin-top: clamp(48px, 7vh, 96px); display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); color: #fff; }
        .stat { padding: clamp(20px, 3vw, 40px) clamp(18px, 2.4vw, 32px); border-left: 1px solid var(--s-line-2); }
        .stat:first-child { border-left: none; padding-left: 0; }
        .stat-n { font-size: clamp(2.8rem, 6vw, 5.4rem); color: #fff; display: flex; align-items: baseline; }
        .stat-l { margin-top: 12px; font-size: 0.62rem; font-weight: 800; letter-spacing: 0.24em; color: var(--s-mute); }
        @media (max-width: 900px) {
          .who { grid-template-columns: minmax(0, 1fr); align-items: start; }
        }
        @media (max-width: 640px) {
          .who-points { grid-template-columns: 1fr; gap: 18px; }
          .stats { grid-template-columns: 1fr 1fr; }
          .stat { padding: 22px 18px 24px; }
          .stat-n { font-size: 2.7rem; }
          .stat:nth-child(3) { border-left: none; padding-left: 0; }
          .stat:nth-child(n+3) { border-top: 1px solid var(--s-line-2); }
        }

        /* ══ 02 TKO TE VODI ═══════════════════════════════════════ */
        .ld-headr { justify-self: end; display: flex; flex-direction: column; align-items: flex-start; gap: clamp(16px, 2.4vh, 24px); }
        .ld-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(14px, 2vw, 24px); }
        /* obje kartice u redu jednako visoke (viša poleđina rasteže i susjednu) */
        .ld { perspective: 1800px; display: flex; }
        .ld-btn, .ld-inner { height: 100%; }
        /* Visina kartice prati visinu ekrana (zaglavlje + kartice stanu u okvir).
           Lica su složena u istu ćeliju mreže: kartica je visoka koliko viša
           strana, pa poleđina s uspjesima nikad nije odrezana. */
        .ld-btn {
          --ld-h: clamp(400px, calc(100svh - 340px), 580px);
          display: block; width: 100%; flex: 1; padding: 0; margin: 0;
          background: none; border: none; cursor: pointer; text-align: left; color: #fff; font: inherit;
          -webkit-tap-highlight-color: transparent;
          /* bez preserve-3d ovdje mobilni preglednici spljošte 3D i kratko pokažu
             zrcaljenu prednju stranu prije nego se iscrta stražnja */
          -webkit-transform-style: preserve-3d; transform-style: preserve-3d;
        }
        .ld-inner { position: relative; display: grid; width: 100%; transform-style: preserve-3d; transition: transform 0.8s var(--s-ease); }
        .ld-inner.is-flipped { transform: rotateY(180deg); }
        .ld-face {
          /* border-box: razmak poleđine ulazi u visinu (inače je kartica 70 px viša od --ld-h) */
          position: relative; grid-area: 1 / 1; display: block; overflow: hidden; min-height: var(--ld-h); box-sizing: border-box;
          -webkit-backface-visibility: hidden; backface-visibility: hidden;
          border: 1px solid var(--s-line-2); box-shadow: var(--s-card-shadow);
        }
        /* lice su u istoj ravnini; mali razmak u Z sprječava treperenje na mobitelu */
        .ld-front { background: #111; transform: translateZ(1px); }
        .ld-back { background: var(--s-card); transform: rotateY(180deg) translateZ(1px); display: flex; flex-direction: column; padding: clamp(20px, 2.4vw, 34px); }
        .ld-front img { filter: grayscale(1) contrast(1.06); transition: filter 0.6s ease, transform 1s var(--s-ease); }
        .ld-btn:hover .ld-front img { filter: grayscale(0.1) contrast(1.02); transform: scale(1.03); }
        .ld-shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,10,10,0.2) 0%, transparent 30%, rgba(10,10,10,0.55) 62%, rgba(10,10,10,0.97) 100%); }
        .ld-idx { position: absolute; top: 16px; left: 18px; font-family: var(--fd); font-weight: 700; font-size: 0.85rem; letter-spacing: 0.14em; padding: 6px 9px; background: #0a0a0a; border: 1px solid var(--s-line-2); }
        .ld-front-body { position: absolute; left: 0; right: 0; bottom: 0; display: flex; flex-direction: column; align-items: flex-start; padding: clamp(22px, 3vw, 38px); }
        .ld-role { color: rgba(255,255,255,0.72); }
        .ld-name { display: block; font-family: var(--fd); font-weight: 700; font-size: clamp(2.1rem, 3.6vw, 3.2rem); line-height: 1; margin-top: 10px; text-transform: uppercase; }
        .ld-name span { color: rgba(255,255,255,0.42); }
        .ld-name--sm { font-size: clamp(1.6rem, 2.4vw, 2.2rem); }
        .ld-nick { margin-top: 8px; font-size: 0.82rem; color: var(--s-mute); letter-spacing: 0.08em; }
        .ld-hint { display: inline-flex; align-items: center; gap: 8px; margin-top: 16px; padding: 9px 12px; border: 1px solid rgba(255,255,255,0.3); background: rgba(10,10,10,0.6); font-size: 0.6rem; font-weight: 800; letter-spacing: 0.2em; text-transform: uppercase; color: #fff; transition: background 0.25s, color 0.25s, border-color 0.25s; }
        .ld-btn:hover .ld-front .ld-hint { background: #fff; color: #000; border-color: #fff; }
        .ld-ghost { position: absolute; top: -0.12em; right: 14px; font-family: var(--fd); font-weight: 700; font-size: clamp(7rem, 13vw, 12rem); line-height: 1; color: rgba(255,255,255,0.035); pointer-events: none; }
        .ld-back-body { position: relative; display: flex; flex-direction: column; margin: auto 0; }
        .ld-bio { display: block; margin-top: clamp(10px, 1.6vh, 14px); font-size: 0.88rem; line-height: 1.6; color: var(--s-dim); }
        .ld-ach { display: block; margin-top: clamp(12px, 2vh, 18px); border-top: 1px solid var(--s-line); }
        .ld-ach-i { position: relative; display: block; padding: 7px 0 7px 22px; border-bottom: 1px solid var(--s-line); font-size: 0.84rem; color: rgba(255,255,255,0.84); line-height: 1.45; }
        .ld-ach-i::before { content: ''; position: absolute; left: 0; top: calc(7px + 0.72em); width: 10px; height: 2px; background: var(--s-accent); }
        .ld-hint--back { align-self: flex-start; margin-top: 16px; flex-shrink: 0; background: transparent; color: var(--s-mute); border-color: var(--s-line-2); }
        .ld-btn:hover .ld-back .ld-hint { color: #fff; border-color: #fff; }
        @media (prefers-reduced-motion: reduce) { .ld-inner { transition: none; } }
        @media (max-width: 860px) {
          .ld-grid { grid-template-columns: minmax(0, 1fr); }
          .ld-btn { --ld-h: clamp(500px, 132vw, 600px); }
          .ld-headr { justify-self: start; }
        }

        /* ══ 04 KATEGORIJE ════════════════════════════════════════ */
        .cat-label { display: flex; align-items: center; gap: 16px; margin-bottom: clamp(12px, 1.8vh, 18px); font-size: 0.62rem; font-weight: 800; letter-spacing: 0.3em; color: var(--s-mute); }
        .cat-label i { flex: 1; height: 1px; background: var(--s-line); }
        .ages { grid-template-columns: repeat(6, minmax(0, 1fr)); }
        .age { position: relative; display: flex; flex-direction: column; padding: clamp(16px, 2.2vh, 26px) clamp(14px, 1.6vw, 22px); min-height: clamp(116px, 15vh, 170px); transition: background 0.25s; }
        .age:hover { background: var(--s-card-2); }
        .age-i { font-size: 0.6rem; font-weight: 800; letter-spacing: 0.2em; color: var(--s-accent); }
        .age-n { margin-top: 10px; font-size: 0.7rem; font-weight: 800; letter-spacing: 0.18em; color: rgba(255,255,255,0.78); }
        .age-y { margin-top: auto; font-size: clamp(1.9rem, 2.8vw, 2.6rem); }
        .age-u { font-size: 0.64rem; color: var(--s-mute); margin-top: 4px; letter-spacing: 0.08em; }
        .weights { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(12px, 1.6vw, 20px); }
        .wt-h { display: flex; justify-content: space-between; align-items: center; padding: clamp(12px, 1.8vh, 16px) 20px; border-bottom: 1px solid var(--s-line); font-size: 0.66rem; font-weight: 800; letter-spacing: 0.3em; }
        .wt-c { font-family: var(--fd); letter-spacing: 0.06em; color: var(--s-mute); }
        .wt-g { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1px; background: var(--s-line); }
        .wt-cell { background: var(--s-card); display: flex; align-items: baseline; justify-content: center; gap: 3px; padding: clamp(14px, 2.2vh, 26px) 4px; transition: background 0.2s; }
        /* širok ekran: svih 8 kategorija u jednom retku po spolu (niža sekcija) */
        @media (min-width: 1100px) {
          .wt-g { grid-template-columns: repeat(8, minmax(0, 1fr)); }
          .wt-cell { flex-direction: column; align-items: center; gap: 2px; }
        }
        .wt-cell:hover { background: var(--s-card-2); }
        .wt-cell .s-num { font-size: clamp(1.25rem, 1.9vw, 1.7rem); }
        .wt-cell small { font-size: 0.62rem; color: var(--s-mute); font-weight: 600; }
        .cat-note { display: flex; align-items: center; gap: 12px; margin-top: clamp(20px, 3.4vh, 40px); padding-top: clamp(14px, 2vh, 20px); border-top: 1px solid var(--s-line); font-size: 0.62rem; font-weight: 700; letter-spacing: 0.16em; color: var(--s-mute); line-height: 1.6; }
        .cat-note i { width: 6px; height: 6px; background: var(--s-accent); flex-shrink: 0; }
        @media (max-width: 1000px) { .ages { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
        @media (max-width: 720px) { .weights { grid-template-columns: minmax(0, 1fr); } }
        @media (max-width: 520px) {
          .ages { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .age { min-height: 138px; }
        }

        /* ══ 05 ŠTO DOBIVAŠ ═══════════════════════════════════════ */
        .offer { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.7fr); gap: clamp(14px, 2vw, 24px); align-items: stretch; }
        .of { display: flex; flex-direction: column; padding: clamp(22px, 3.8vh, 44px) clamp(22px, 3vw, 44px); }
        .of--light { background: var(--s-bone); color: var(--s-ink); }
        .of-label { font-size: 0.62rem; font-weight: 800; letter-spacing: 0.28em; color: var(--s-mute); }
        .of--light .of-label { color: rgba(0,0,0,0.55); }
        .of-title { font-family: var(--fd); font-weight: 700; text-transform: uppercase; font-size: clamp(1.7rem, min(2.8vw, 4.6vh), 2.5rem); line-height: 1; margin: 10px 0 clamp(14px, 2.4vh, 26px); color: inherit !important; }
        .of-list { list-style: none; margin: 0 0 clamp(18px, 2.8vh, 32px); padding: 0; flex: 1; align-content: start; }
        .of-list li { display: grid; grid-template-columns: 36px minmax(0, 1fr); gap: 10px; padding: clamp(10px, 1.7vh, 16px) 0; border-top: 1px solid var(--s-line); }
        /* trenerstvo ima 5 stavki: na širem ekranu u dva stupca, da kartica ne bude viša od ekrana */
        @media (min-width: 1100px) {
          .of--light .of-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: clamp(20px, 2.4vw, 32px); }
          .of--light .of-list li:last-child:nth-child(odd) { grid-column: 1 / -1; }
        }
        .of--light .of-list li { border-top-color: rgba(0,0,0,0.12); }
        .of--light .of-n { color: var(--s-accent-ink); }
        .of-n { font-family: var(--fd); font-weight: 700; font-size: 1rem; color: var(--s-accent); line-height: 1.35; }
        .of-it { font-size: 0.8rem; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 6px; }
        .of-d { margin: 0; font-size: 0.84rem; line-height: 1.56; color: var(--s-dim); }
        .of--light .of-d { color: rgba(0,0,0,0.66) !important; }
        .of .s-btn { align-self: flex-start; }
        @media (max-width: 1100px) { .offer { grid-template-columns: minmax(0, 1.14fr) minmax(0, 0.86fr); } }
        @media (max-width: 900px) { .offer { grid-template-columns: minmax(0, 1fr); } }

        /* ══ 06 FAQ ═══════════════════════════════════════════════ */
        .faq { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: clamp(32px, 6vw, 96px); align-items: start; }
        .faq-item { border-bottom: 1px solid var(--s-line); }
        .faq-item:first-child { border-top: 1px solid var(--s-line); }
        .faq-item summary { list-style: none; cursor: pointer; display: grid; grid-template-columns: 36px minmax(0, 1fr) 22px; gap: 12px; align-items: center; padding: clamp(16px, 2.6vh, 24px) 0; }
        .faq-item summary::-webkit-details-marker { display: none; }
        .faq-n { font-family: var(--fd); font-weight: 700; font-size: 0.82rem; color: var(--s-mute); }
        .faq-q { font-size: clamp(0.95rem, 1.6vw, 1.08rem); font-weight: 600; line-height: 1.45; transition: color 0.2s; }
        .faq-item summary:hover .faq-q { color: rgba(255,255,255,0.72); }
        .faq-plus { position: relative; width: 14px; height: 14px; justify-self: end; }
        .faq-plus::before, .faq-plus::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 2px; margin-top: -1px; background: #fff; transition: transform 0.35s var(--s-ease); }
        .faq-plus::after { transform: rotate(90deg); }
        .faq-item[open] .faq-plus::after { transform: rotate(0deg); }
        .faq-item.is-closing .faq-plus::after { transform: rotate(90deg); }
        .faq-item.is-closing .faq-n { color: var(--s-mute); }
        .faq-body { overflow: hidden; }
        .faq-item[open]:not(.is-closing) summary .faq-q { color: #fff; }
        .faq-item[open] .faq-n { color: var(--s-accent); transition: color 0.3s; }
        .faq-a { margin: 0; padding: 0 34px 26px 48px; font-size: 0.92rem; line-height: 1.8; max-width: 68ch; }
        @media (max-width: 860px) { .faq { grid-template-columns: minmax(0, 1fr); } }
        @media (max-width: 520px) { .faq-a { padding: 0 0 22px 48px; } }

        /* ══ CTA ══════════════════════════════════════════════════ */
        .cta { overflow: hidden; border-top: 1px solid var(--s-line); text-align: center; padding-top: clamp(110px, 14vw, 200px); padding-bottom: clamp(110px, 14vw, 200px); }
        .cta .cta-mark { position: absolute; left: 50%; top: 50%; width: min(760px, 120vw); transform: translate(-50%, -50%); opacity: 0.07; pointer-events: none; }
        .cta-in { display: flex; flex-direction: column; align-items: center; }
        .cta-title { font-family: var(--fd); font-weight: 700; text-transform: uppercase; font-size: clamp(3.4rem, 11vw, 10rem); line-height: 1; letter-spacing: -0.015em; margin: 0; }
        .cta-sub { margin: clamp(22px, 3vw, 32px) auto 0; text-align: center; }
        .cta-btns { justify-content: center; }
        @media (max-width: 768px) { .cta-btns { width: 100%; } }

        /* ══ Natrag na vrh ════════════════════════════════════════ */
        .s-top { position: fixed; right: 20px; bottom: 20px; z-index: 500; width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; background: #fff; color: #000; border: 1px solid #fff; cursor: pointer; opacity: 0; transform: translateY(10px); pointer-events: none; transition: opacity 0.35s var(--s-ease), transform 0.35s var(--s-ease), background 0.2s, color 0.2s, border-color 0.2s, box-shadow 0.3s; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
        .s-top.on { opacity: 1; transform: none; pointer-events: auto; }
        .s-top:hover { background: var(--s-accent); color: #fff; border-color: var(--s-accent); box-shadow: 0 10px 30px var(--s-accent-glow); }

        /* ══ Mobitel: gušće, da hero stane na prvi ekran ═════════ */
        @media (max-width: 560px) {
          .hero { min-height: 100svh; padding-top: 80px !important; }
          .hero-in { gap: 8px; padding: 8px 0 0; }
          .hero-title { font-size: clamp(3rem, 15vw, 4rem); margin-bottom: 14px; }
          .hero-title .s-outline { -webkit-text-stroke-width: 2px; }
          .hero-btns { gap: 10px; }
          .hero-btns .s-btn { flex: 1 1 auto; }
          .hero-stage { max-width: 300px; }
          .hero-est { left: -6px; }
          .hero-est b { font-size: 1.4rem; }
          .hero-foot { margin-top: 4px; padding: 6px 0 18px; }
          .hero-scroll { gap: 8px; }
          .hero-scroll i { height: 26px; }

          .who-intro { margin-top: 16px; padding-left: 14px; }
          .who-points { margin-top: 18px; gap: 14px; }
          .who-points > div { padding-top: 14px; }
          .who-pt { font-size: 1.05rem; margin-bottom: 4px; }
          .who-gallery { margin-top: 28px; }
          .stats { margin-top: 32px; }
          .stat { padding: 16px 14px 18px; }
          .stat-n { font-size: 2.2rem; }
          .stat-l { margin-top: 8px; font-size: 0.56rem; letter-spacing: 0.2em; }

          .ld-btn { --ld-h: clamp(380px, 106vw, 480px); }
          .ld-front-body { padding: 20px; }
          .ld-name { font-size: 2.1rem; margin-top: 8px; }
          .ld-name--sm { font-size: 1.7rem; }
          .ld-hint { margin-top: 14px; padding: 8px 10px; }
          .ld-back { padding: 22px 20px; }
          .ld-bio { font-size: 0.86rem; line-height: 1.6; }
          .ld-ach-i { padding: 8px 0 8px 20px; font-size: 0.8rem; }
          .ld-ach-i::before { top: calc(8px + 0.75em); }

          .ages { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .age { min-height: 100px; padding: 12px 10px; }
          .age-n { margin-top: 6px; font-size: 0.56rem; letter-spacing: 0.12em; }
          .age-y { font-size: 1.5rem; }
          .wt-h { padding: 11px 14px; }
          .wt-cell { padding: 12px 2px; }
          .wt-cell .s-num { font-size: 1.15rem; }

          .of { padding: 22px 18px; }
          .of-title { font-size: 1.6rem; }
          .of-list li { grid-template-columns: 26px minmax(0, 1fr); gap: 8px; padding: 10px 0; }
          .of-it { font-size: 0.72rem; margin-bottom: 4px; }
          .of-d { font-size: 0.8rem; line-height: 1.5; }

          .faq-item summary { grid-template-columns: 26px minmax(0, 1fr) 16px; gap: 10px; padding: 14px 0; }
          .faq-q { font-size: 0.9rem; }
          .faq-a { padding: 0 0 18px 36px; font-size: 0.86rem; line-height: 1.65; }

          .cta { padding-top: 64px; padding-bottom: 64px; }
          .cta-title { font-size: clamp(2.6rem, 13vw, 3.4rem); }
          .cta-sub { margin-top: 14px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .ht > span, .hero-up, .hero-scroll i::after { animation: none; }
          .hero-bg, .hero-sky { transition: none; }
        }
      `}</style>
    </div>
  )
}
