'use client'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { coachSlug } from '@/lib/coaching'
import { ArrowLeft, ArrowRight, Instagram } from 'lucide-react'
import { Num } from '@/components/ui/num'
import { useReveal } from '@/app/components/site/use-reveal'
import type { Coach, Lang } from '@/lib/coaching'

import type { CoachStat } from '@/lib/public-data'
export type { CoachStat }
type Labels = { choose: string; selected: string; athletes: string; experience: string; style: string; category: string; swipe: string; prev: string; next: string }

/**
 * Odabir trenera kao odabir junaka u igri: velika fotografija i "statistika"
 * odabranog trenera, a ispod popis svih trenera. Strelice (i ←/→ na tipkovnici),
 * na mobitelu povlačenje prstom po fotografiji. Brojke snage su stvarne
 * (lwlup_members); polja kojih nema se ne prikazuju.
 */
export default function CoachSelect({ head, coaches, stats, L, labels, cta }: {
  /** naslov sekcije; popis trenera stoji desno od njega (kao izbornik likova) */
  head: ReactNode
  coaches: Coach[]; stats: Record<string, CoachStat>; L: Lang; labels: Labels; cta: { href: string }
}) {
  const rv = useReveal()
  const n = coaches.length
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const go = (d: number) => { setDir(d >= 0 ? 1 : -1); setI(x => (x + d + n) % n) }
  const pick = (k: number) => { if (k === i) return; setDir(k > i ? 1 : -1); setI(k) }

  // na mobitelu je popis vodoravna traka: odabrani trener ostaje vidljiv (bez pomicanja stranice)
  const roster = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const r = roster.current, el = r?.children[i] as HTMLElement | undefined
    if (!r || !el || r.scrollWidth <= r.clientWidth) return
    r.scrollTo({ left: el.offsetLeft - (r.clientWidth - el.offsetWidth) / 2, behavior: 'smooth' })
  }, [i])

  // povlačenje: samo vodoravno, okomito ostaje skrolanje stranice
  const sw = useRef<{ x: number; y: number; id: number } | null>(null)
  const onDown = (e: RPointerEvent) => { if (e.pointerType !== 'mouse') sw.current = { x: e.clientX, y: e.clientY, id: e.pointerId } }
  const onUp = (e: RPointerEvent) => {
    const s = sw.current; sw.current = null
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x, dy = e.clientY - s.y
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
  }

  const c = coaches[i]
  const st = stats[c.name]
  const [first, ...rest] = c.name.split(' ')
  // traka = udio lifta u totalu (S + B + D), pa se vidi koji je lift nosivi
  const sum = st ? st.squat + st.bench + st.deadlift : 0
  const lifts = st && st.total > 0 ? ([['SQUAT', st.squat], ['BENCH', st.bench], ['DEADLIFT', st.deadlift]] as const) : null
  const tiles = [
    st?.category ? { k: labels.category, v: st.category } : null,
    st && st.total > 0 ? { k: 'TOTAL', v: <><Num value={st.total} /><small>kg</small></> } : null,
    st && st.glp > 0 ? { k: 'GLP', v: <Num value={st.glp} /> } : null,
    c.athletes ? { k: labels.athletes, v: <Num value={c.athletes} />, accent: true } : null,
  ].filter(Boolean) as { k: string; v: React.ReactNode; accent?: boolean }[]

  return (
    <div className="cs" onKeyDown={onKey}>
      <div ref={rv.ref} className={'s-head cs-head ' + rv.cls}>
        {head}
        {/* popis trenera (kao odabir lika) */}
        <div ref={roster} className="cs-roster" role="tablist" aria-label="Treneri">
          {coaches.map((x, k) => (
            <button key={x.name} type="button" role="tab" aria-selected={k === i} className={'cs-pick' + (k === i ? ' on' : '')} onClick={() => pick(k)}>
              <span className="cs-pick-img"><Image src={x.photo} alt="" fill sizes="160px" quality={50} style={{ objectFit: 'cover', objectPosition: '50% 25%' }} /></span>
              <span className="cs-pick-n">{String(k + 1).padStart(2, '0')}</span>
              <span className="cs-pick-name"><span>{x.name.split(' ')[0]}</span> <span>{x.name.split(' ').slice(1).join(' ')}</span></span>
            </button>
          ))}
        </div>

      </div>

      <div className="cs-stage">
        {/* fotografije su složene jedna na drugu; mijenja se samo prozirnost i pomak */}
        <div className="cs-photo" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { sw.current = null }}>
          {coaches.map((x, k) => (
            <div key={x.name} className={'cs-img' + (k === i ? ' on' : '')} aria-hidden={k !== i}>
              <Image src={x.photo} alt={k === i ? x.name : ''} fill sizes="(max-width: 900px) 100vw, 60vw" quality={75} priority={k === 0}
                style={{ objectFit: 'cover', objectPosition: '50% 25%' }} draggable={false} />
            </div>
          ))}
          <span className="cs-shade" />
          <span className="cs-count"><b>{String(i + 1).padStart(2, '0')}</b> / {String(n).padStart(2, '0')}</span>
          <span className="cs-tag">{labels.selected}</span>
          <div className="cs-arrows">
            <button type="button" onClick={() => go(-1)} aria-label={labels.prev}><ArrowLeft size={18} /></button>
            <button type="button" onClick={() => go(1)} aria-label={labels.next}><ArrowRight size={18} /></button>
          </div>
          <span className="cs-swipe" aria-hidden>← {labels.swipe} →</span>
        </div>

        <div key={c.name} className="cs-info" style={{ '--dx': `${dir * 24}px` } as CSSProperties} aria-live="polite">
          <div className="cs-top">
            <span className="s-label cs-role">{c.role[L]}</span>
            {st?.nickname && <span className="cs-nick">„{st.nickname}“</span>}
          </div>
          <h3 className="cs-name">{first}<br /><span>{rest.join(' ')}</span></h3>
          <p className="s-body cs-bio">{c.bio[L]}</p>

          {tiles.length > 0 && (
            <div className={'cs-tiles' + (tiles.length === 4 ? ' cs-tiles--4' : '')} style={{ '--n': tiles.length } as CSSProperties}>
              {tiles.map(tl => (
                <div key={tl.k} className={'cs-tile' + (tl.accent ? ' cs-tile--acc' : '')}>
                  <b>{tl.v}</b><span>{tl.k}</span>
                </div>
              ))}
            </div>
          )}

          {lifts && (
            <div className="cs-bars">
              {lifts.map(([k, v], li) => (
                <div key={k} className="cs-bar">
                  <span className="cs-bar-k">{k}</span>
                  <span className="cs-bar-t"><i style={{ '--w': `${sum ? (v / sum) * 100 : 0}%`, animationDelay: `${120 + li * 90}ms` } as CSSProperties} /></span>
                  <span className="cs-bar-p">{sum ? Math.round((v / sum) * 100) : 0}%</span>
                  <span className="cs-bar-v">{v}<small>kg</small></span>
                </div>
              ))}
            </div>
          )}

          {(c.experience || c.style) && (
            <dl className="cs-more">
              {c.experience && <div><dt>{labels.experience}</dt><dd>{c.experience[L]}</dd></div>}
              {c.style && <div><dt>{labels.style}</dt><dd>{c.style[L]}</dd></div>}
            </dl>
          )}

          <div className="cs-actions">
            <Link href={`${cta.href}?trener=${coachSlug(c.name)}`} className="s-btn">{labels.choose} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></Link>
            {st?.instagram && (
              <a href={st.instagram} target="_blank" rel="noopener noreferrer" className="s-btn s-btn--ghost cs-ig" aria-label={`${c.name} na Instagramu`}>
                <Instagram size={16} />
              </a>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .cs { position: relative; }
        .cs-head { grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); }
        .cs-stage { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr); border: 1px solid var(--s-line-2); background: var(--s-card); box-shadow: var(--s-card-shadow); }
        .cs-photo { position: relative; min-height: clamp(420px, calc(100svh - 340px), 680px); overflow: hidden; background: #0d0d0d; border-right: 1px solid var(--s-line); touch-action: pan-y; user-select: none; -webkit-user-select: none; }
        .cs-img { position: absolute; inset: 0; opacity: 0; transform: scale(1.06); transition: opacity 0.6s ease, transform 1.1s var(--s-ease); }
        .cs-img.on { opacity: 1; transform: none; }
        .cs-img img { filter: grayscale(0.35) contrast(1.06); pointer-events: none; }
        .cs-shade { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(180deg, rgba(10,10,10,0.35) 0%, transparent 22%, transparent 62%, rgba(10,10,10,0.85) 100%), radial-gradient(ellipse 80% 50% at 50% 100%, rgba(155,92,255,0.22), transparent 70%); }
        .cs-count { position: absolute; top: 16px; left: 18px; font-family: var(--fd); font-size: 0.95rem; letter-spacing: 0.1em; color: var(--s-mute); }
        .cs-count b { color: #fff; font-size: 1.3rem; }
        .cs-tag { position: absolute; top: 16px; right: 16px; padding: 6px 10px; background: var(--s-accent-ink); color: #fff; font-size: 0.56rem; font-weight: 800; letter-spacing: 0.22em; }
        .cs-arrows { position: absolute; left: 16px; bottom: 16px; display: flex; gap: 8px; }
        .cs-arrows button { width: 48px; height: 48px; display: inline-flex; align-items: center; justify-content: center; background: rgba(10,10,10,0.7); color: #fff; border: 1px solid rgba(255,255,255,0.3); cursor: pointer; backdrop-filter: blur(6px); transition: background 0.2s, color 0.2s, border-color 0.2s; }
        .cs-arrows button:hover { background: #fff; color: #000; border-color: #fff; }
        .cs-swipe { display: none; position: absolute; right: 16px; bottom: 26px; font-size: 0.58rem; font-weight: 800; letter-spacing: 0.24em; color: rgba(255,255,255,0.7); }

        .cs-info { display: flex; flex-direction: column; padding: clamp(22px, min(3vw, 4.4vh), 44px) clamp(24px, 3.2vw, 48px); min-width: 0; animation: csIn 0.6s var(--s-ease) both; }
        @keyframes csIn { from { opacity: 0; transform: translateX(var(--dx, 24px)); } to { opacity: 1; transform: none; } }
        .cs-role { color: var(--s-accent); }
        .cs-top { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; }
        .cs-name { font-family: var(--fd); font-weight: 700; text-transform: uppercase; font-size: clamp(2.6rem, min(4.6vw, 6.6vh), 4.4rem); line-height: 1.02; margin: clamp(8px, 1.4vh, 14px) 0 0; letter-spacing: -0.01em; }
        .cs-name span { color: rgba(255,255,255,0.4); }
        .cs-nick { font-size: 0.8rem; letter-spacing: 0.08em; color: var(--s-mute); white-space: nowrap; }
        .cs-bio { margin: clamp(12px, 2vh, 20px) 0 0; max-width: 52ch; }
        .cs-tiles { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); padding: 1px 0 0 1px; margin-top: clamp(14px, 2.6vh, 26px); }
        .cs-tile { background: #121212; box-shadow: 0 0 0 1px var(--s-line); margin: 0 1px 1px 0; padding: clamp(10px, 1.6vh, 14px) 16px; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
        .cs-tile b { display: flex; align-items: baseline; min-width: 0; overflow: hidden; font-family: var(--fd); font-weight: 700; font-size: clamp(1.4rem, 2vw, 1.9rem); line-height: 1; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .cs-tile b small { font-size: 0.45em; color: var(--s-mute); margin-left: 3px; font-family: var(--fm); }
        .cs-tile span { font-size: 0.52rem; font-weight: 800; letter-spacing: 0.22em; color: var(--s-mute); }
        .cs-tile--acc b { color: var(--s-accent); }
        .cs-bars { display: flex; flex-direction: column; gap: clamp(6px, 1.1vh, 10px); margin-top: clamp(14px, 2.4vh, 22px); }
        .cs-bar { display: grid; grid-template-columns: 78px minmax(0, 1fr) 40px 70px; gap: 12px; align-items: center; }
        .cs-bar-p { font-size: 0.72rem; font-weight: 700; color: var(--s-accent); text-align: right; font-variant-numeric: tabular-nums; }
        .cs-bar-k { font-size: 0.56rem; font-weight: 800; letter-spacing: 0.2em; color: var(--s-dim); }
        .cs-bar-t { position: relative; height: 6px; background: rgba(255,255,255,0.08); overflow: hidden; }
        .cs-bar-t i { position: absolute; left: 0; top: 0; bottom: 0; width: var(--w); background: linear-gradient(90deg, var(--s-accent-ink), var(--s-accent)); transform-origin: left; animation: csBar 0.9s var(--s-ease) both; }
        @keyframes csBar { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .cs-bar-v { font-family: var(--fd); font-weight: 600; font-size: 1.05rem; text-align: right; font-variant-numeric: tabular-nums; }
        .cs-bar-v small { font-size: 0.6em; color: var(--s-mute); margin-left: 2px; font-family: var(--fm); }
        .cs-more { margin: clamp(16px, 2.6vh, 24px) 0 0; display: grid; gap: 12px; }
        .cs-more div { display: grid; grid-template-columns: 130px minmax(0, 1fr); gap: 12px; padding-top: 12px; border-top: 1px solid var(--s-line); }
        .cs-more dt { font-size: 0.56rem; font-weight: 800; letter-spacing: 0.22em; color: var(--s-mute); padding-top: 3px; }
        .cs-more dd { margin: 0; font-size: 0.9rem; line-height: 1.6; color: var(--s-dim); }
        .cs-actions { display: flex; gap: 10px; margin-top: auto; padding-top: clamp(16px, 2.6vh, 28px); }
        .cs-ig { padding: 0 18px; }

        .cs-roster { container-type: inline-size; display: grid; grid-template-columns: repeat(${n}, minmax(0, 1fr)); gap: clamp(6px, 0.8vw, 10px); }
        .cs-pick { position: relative; display: flex; align-items: center; gap: 12px; padding: 6px; background: var(--s-card); border: 1px solid var(--s-line); color: var(--s-dim); font: inherit; text-align: left; cursor: pointer; transition: border-color 0.25s, background 0.25s, color 0.25s, transform 0.35s var(--s-ease); }
        .cs-pick:hover { border-color: var(--s-line-3); color: #fff; transform: translateY(-2px); }
        .cs-pick.on { border-color: var(--s-accent); color: #fff; background: linear-gradient(180deg, rgba(155,92,255,0.14), rgba(155,92,255,0.02)), var(--s-card); }
        .cs-pick.on::after { content: ''; position: absolute; left: -1px; right: -1px; top: -1px; height: 3px; background: var(--s-accent); }
        .cs-pick-img { position: relative; flex-shrink: 0; width: 46px; height: 46px; overflow: hidden; background: #111; }
        .cs-pick-img img { filter: grayscale(1); transition: filter 0.3s; }
        .cs-pick.on .cs-pick-img img, .cs-pick:hover .cs-pick-img img { filter: none; }
        .cs-pick-n { display: none; position: absolute; top: 6px; right: 8px; font-family: var(--fd); font-size: 0.7rem; color: var(--s-faint); }
        .cs-pick-name { font-size: 0.66rem; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; line-height: 1.35; min-width: 0; overflow-wrap: break-word; }
        .cs-pick-name > span { display: block; }
        /* uzak popis (uz naslov iznad 1360 px, ili oko 900–1000 px): fotografija iznad imena,
           da prezime ima cijelu širinu kartice i ne lomi se usred riječi */
        @container (max-width: 860px) {
          .cs-pick { flex-direction: column; align-items: stretch; gap: 8px; padding: 5px 5px 10px; }
          .cs-pick-img { width: 100%; height: auto; aspect-ratio: 16 / 10; }
          .cs-pick-n { display: block; top: 11px; right: 12px; color: #fff; text-shadow: 0 1px 6px rgba(0,0,0,0.7); }
          .cs-pick-name { padding: 0 4px; }
        }

        @media (max-width: 1360px) {
          .cs-head { grid-template-columns: minmax(0, 1fr); align-items: start; }
        }
        @media (max-width: 900px) {
          .cs-stage { grid-template-columns: minmax(0, 1fr); }
          .cs-photo { min-height: 0; border-right: none; border-bottom: 1px solid var(--s-line); }
          .cs-arrows { display: none; }
          .cs-swipe { display: block; }
          .cs-roster { display: flex; overflow-x: auto; scroll-snap-type: x proximity; margin: 0 -20px; padding: 3px 20px 4px; scrollbar-width: none; }
          .cs-roster::-webkit-scrollbar { display: none; }
          .cs-pick { flex: 0 0 auto; scroll-snap-align: center; flex-direction: column; align-items: flex-start; width: 92px; padding: 5px; gap: 6px; }
          .cs-pick:hover { transform: none; }
          .cs-pick-img { width: 100%; height: auto; aspect-ratio: 1; }
          .cs-pick-n { display: block; top: 10px; right: 12px; color: #fff; text-shadow: 0 1px 6px rgba(0,0,0,0.7); }
          .cs-pick-name { padding: 0; font-size: 0.54rem; }
          .cs-photo { aspect-ratio: 4 / 3.6; }
          .cs-more div { grid-template-columns: minmax(0, 1fr); gap: 4px; }
          .cs-actions .s-btn:first-child { flex: 1; }
        }
        @media (max-width: 1180px) and (min-width: 901px) {
          .cs-tiles--4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 520px) {
          .cs-tiles--4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .cs-bar { grid-template-columns: 62px minmax(0, 1fr) 34px 58px; gap: 8px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .cs-info, .cs-bar-t i { animation: none; }
          .cs-img { transition: opacity 0.2s; transform: none; }
        }
      `}</style>
    </div>
  )
}
