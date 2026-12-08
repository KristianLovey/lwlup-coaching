'use client'
import { useEffect, useState } from 'react'
import Image from 'next/image'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import Navbar from '@/app/components/Navbar'
import Footer from '@/app/components/Footer'
import { useLanguage } from '@/context/LanguageContext'
import { createClient } from '@/lib/supabase/client'
import { COACHES, COACHES_PAGE, SCREENS, type Lang } from '@/lib/coaching'
import CoachSelect, { type CoachStat } from './CoachSelect'
import PageHero from '@/app/components/site/PageHero'
import PageCta from '@/app/components/site/PageCta'
import { Eyebrow } from '@/app/components/site/Eyebrow'
import { useReveal } from '@/app/components/site/use-reveal'
import '@/app/site.css'

const supabase = createClient()

/** Screenshot kao prozor aplikacije u perspektivi. Bez datoteke: uredan prazan okvir. */
function ShotRow({ file, w, h, title, desc, index, soon }: {
  file: string; w: number; h: number; title: string; desc: string; index: number; soon: string
}) {
  const rv = useReveal()
  // 0 = optimizirana slika, 1 = original bez optimizatora (ako /_next/image zapne), 2 = nema je
  const [fail, setFail] = useState(0)
  const missing = fail >= 2
  return (
    <div ref={rv.ref} className={`tr-row${index % 2 ? ' tr-row-flip' : ''}${rv.inView ? ' is-in' : ''}`}>
      <div className="tr-stage">
        <div className="tr-window">
          <div className="tr-chrome" aria-hidden><i /><i /><i /><span>LWL UP · {title}</span></div>
          {missing ? (
            <div className="tr-shot-empty"><span>{soon}</span></div>
          ) : (
            <Image key={fail} src={`/slike/aplikacija/${file}`} alt={title} width={w} height={h} quality={75}
              sizes="(max-width: 860px) calc(100vw - 48px), 900px" unoptimized={fail === 1}
              loading="eager" decoding="async"
              className="tr-shot" onError={() => setFail(f => f + 1)} />
          )}
        </div>
      </div>
      <div className="tr-row-text">
        <div className="tr-num">{String(index + 1).padStart(2, '0')}</div>
        <h3 className="s-h3 tr-row-title">{title}</h3>
        <p className="s-body tr-row-desc">{desc}</p>
      </div>
    </div>
  )
}

export default function TreneriPage() {
  const { lang, t } = useLanguage()
  const L: Lang = lang === 'en' ? 'en' : 'hr'
  const c = COACHES_PAGE[L]

  // Snaga, kategorija i Instagram iz iste tablice koja puni stranicu Tim
  const [stats, setStats] = useState<Record<string, CoachStat>>({})
  useEffect(() => {
    supabase.from('lwlup_members').select('name, nickname, category, squat, bench, deadlift, total, glp, instagram')
      .in('name', COACHES.map(x => x.name))
      .then(({ data, error }) => {
        if (error) { console.error('treneri: lwlup_members', error); return }
        type Row = { name: string; nickname: string | null; category: string | null; instagram: string | null
          squat: number | null; bench: number | null; deadlift: number | null; total: number | null; glp: number | null }
        setStats(Object.fromEntries(((data ?? []) as Row[]).map(m => [m.name, {
          squat: Number(m.squat) || 0, bench: Number(m.bench) || 0, deadlift: Number(m.deadlift) || 0,
          total: Number(m.total) || 0, glp: Number(m.glp) || 0,
          category: m.category || null, nickname: m.nickname || null, instagram: m.instagram || null,
        }])))
      })
  }, [])

  const head1 = useReveal()

  return (
    <div className="s-page">
      <Navbar variant="solid" />

      <PageHero eyebrow={c.eyebrow} title={c.title} desc={c.desc}>
        <div className="tr-hero-btns">
          <Link href="/survey" className="s-btn">{c.ctaBtn} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></Link>
          <a href="#tim" className="s-btn s-btn--ghost">{c.teamTitle} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></a>
        </div>
      </PageHero>

      {/* ── 01 SUSTAV: screenshotovi ───────────────────────────── */}
      <section id="sustav" className="s-section">
        <div className="s-wrap">
          <div ref={head1.ref} className={'s-head ' + head1.cls}>
            <div>
              <Eyebrow idx="01">{c.appEyebrow}</Eyebrow>
              <h2 className="s-h2">{c.appTitle}</h2>
            </div>
            <p className="s-lead" style={{ maxWidth: '40ch' }}>{c.appDesc}</p>
          </div>
          <div className="tr-rows">
            {SCREENS.map((s, i) => (
              <ShotRow key={s.file} file={s.file} w={s.w} h={s.h} index={i}
                title={s.text[L].title} desc={s.text[L].desc} soon={c.shotSoon} />
            ))}
          </div>
        </div>
      </section>

      {/* ── 02 TRENERI ─────────────────────────────────────────── */}
      <section id="tim" className="s-section s-section--alt s-section--rule">
        <div className="s-wrap">
          <CoachSelect head={
            <div>
              <Eyebrow idx="02">{c.teamEyebrow}</Eyebrow>
              <h2 className="s-h2">{c.teamTitle}</h2>
            </div>
          } coaches={COACHES} stats={stats} L={L} labels={c.pick} cta={{ href: '/survey' }} />
        </div>
      </section>

      <PageCta title={c.ctaTitle} sub={c.ctaDesc} primary={{ href: '/survey', label: c.ctaBtn }} secondary={{ href: '/team', label: t('nav.team') }} />

      <Footer />

      <style>{`
        .tr-hero-btns { display: flex; flex-wrap: wrap; gap: 12px; }

        /* ── screenshot kao prozor aplikacije u perspektivi ── */
        .tr-rows { display: flex; flex-direction: column; gap: clamp(72px, 12vh, 140px); }
        .tr-row { --ry: -12deg; --rx: 4deg; display: grid; grid-template-columns: minmax(0, 1.65fr) minmax(0, 1fr); gap: clamp(36px, 6vw, 96px); align-items: center; }
        .tr-row-flip { --ry: 12deg; grid-template-columns: minmax(0, 1fr) minmax(0, 1.65fr); }
        .tr-row-flip .tr-stage { order: 2; }
        .tr-stage { perspective: 1700px; position: relative; }
        .tr-stage::before { content: ''; position: absolute; inset: 6% 2%; background: radial-gradient(ellipse at center, var(--s-accent-glow) 0%, transparent 70%); filter: blur(20px); opacity: 0.55; pointer-events: none; }
        .tr-window {
          position: relative; overflow: hidden; background: #0d0d0d;
          border: 1px solid var(--s-line-2);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.06), 0 50px 90px -30px rgba(0,0,0,0.9), 0 20px 40px -20px rgba(0,0,0,0.7);
          transform: rotateY(var(--ry)) rotateX(var(--rx));
          transition: transform 0.9s var(--s-ease), opacity 0.7s ease;
        }
        .tr-window:hover { transform: rotateY(calc(var(--ry) * 0.25)) rotateX(1deg); }
        .tr-chrome { display: flex; align-items: center; gap: 6px; padding: 10px 12px; background: #161616; border-bottom: 1px solid var(--s-line); }
        .tr-chrome i { width: 8px; height: 8px; border-radius: 50%; background: rgba(255,255,255,0.18); }
        .tr-chrome i:first-child { background: var(--s-accent); }
        .tr-chrome span { margin-left: 10px; font-size: 0.54rem; font-weight: 800; letter-spacing: 0.22em; color: var(--s-faint); text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .tr-shot { display: block; width: 100%; height: auto; }
        .tr-shot-empty { aspect-ratio: 16 / 9; display: flex; align-items: center; justify-content: center; }
        .tr-shot-empty span { font-size: 0.58rem; letter-spacing: 0.3em; font-weight: 700; color: var(--s-mute); }

        .tr-num { font-family: var(--fd); font-weight: 700; font-size: clamp(3rem, 5vw, 4.4rem); line-height: 1; color: transparent; -webkit-text-stroke: 1.5px rgba(255,255,255,0.3); margin-bottom: 18px; }
        .tr-row-title { margin-bottom: 14px; }
        .tr-row-desc { max-width: 40ch; }

        /* otkrivanje: prozor se zakrene na mjesto, tekst dođe sa strane */
        .tr-row .tr-window { opacity: 0; transform: rotateY(calc(var(--ry) * 2.2)) rotateX(10deg) translateY(36px); }
        .tr-row .tr-row-text { opacity: 0; transform: translateX(18px); transition: opacity 0.7s ease 0.2s, transform 0.8s var(--s-ease) 0.2s; }
        .tr-row-flip .tr-row-text { transform: translateX(-18px); }
        .tr-row.is-in .tr-window { opacity: 1; transform: rotateY(var(--ry)) rotateX(var(--rx)); }
        .tr-row.is-in .tr-window:hover { transform: rotateY(calc(var(--ry) * 0.25)) rotateX(1deg); }
        .tr-row.is-in .tr-row-text { opacity: 1; transform: none; }

        @media (max-width: 860px) {
          .tr-row, .tr-row-flip { --ry: -6deg; --rx: 3deg; grid-template-columns: minmax(0, 1fr); gap: 28px; }
          .tr-row-flip .tr-stage { order: 0; }
          .tr-row .tr-row-text, .tr-row-flip .tr-row-text { transform: translateY(14px); }
        }
        /* puna širina: kvadratna slika umjesto 4:5, da kartica ne bude visoka cijeli ekran */
        @media (max-width: 560px) {
          .tr-hero-btns .s-btn { flex: 1 1 100%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .tr-row .tr-window, .tr-row .tr-row-text { opacity: 1 !important; transform: none !important; transition: none !important; }
          .tr-window, .tr-window:hover { transform: none !important; }
        }
        html[data-perf] .tr-row .tr-window, html[data-perf] .tr-row .tr-row-text { opacity: 1 !important; }
      `}</style>
    </div>
  )
}
