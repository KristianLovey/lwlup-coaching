'use client'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent as RPointerEvent } from 'react'
import Image from 'next/image'
import { ArrowLeft, ArrowRight } from 'lucide-react'

export type GallerySlide = { src: string; alt: string }

/**
 * 3D "coverflow" galerija: aktivna fotografija sprijeda, susjedne zakrenute
 * u dubinu. Na računalu strelice ispod slike (i tipkovnica ←/→), na mobitelu
 * povlačenje prstom; klik na bočnu fotografiju dovodi je naprijed. Beskonačna petlja.
 *
 * Sama se vrti (autoplay ms), ali stane dok je miš ili fokus na galeriji, dok se
 * povlači, dok nije na ekranu ili je kartica u pozadini, i uz prefers-reduced-motion.
 *
 * Pomak je CSS varijabla po kartici, pa se tijekom povlačenja ne mijenja
 * ništa osim transformacija (bez filtera na slikama, zbog brzine).
 * Bez slika (slides = []) zauzima isto mjesto, da se stranica ne pomakne kad stignu.
 */
export default function Gallery({ slides, labels, autoplay = 0 }: {
  slides: GallerySlide[]
  labels: { prev: string; next: string; hint: string; of: string }
  autoplay?: number
}) {
  const n = slides.length
  const [active, setActive] = useState(0)
  const [drag, setDrag] = useState(0)        // pomak u "karticama" tijekom povlačenja
  const [dragging, setDragging] = useState(false)
  const [held, setHeld] = useState({ hover: false, focus: false })
  const [onScreen, setOnScreen] = useState(false)
  const [pageVisible, setPageVisible] = useState(true)
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number; id: number; moved: boolean; locked: 'x' | 'y' | null } | null>(null)
  const lastD = useRef<number[]>([])

  const go = useCallback((delta: number) => { if (n > 0) setActive(a => (((a + delta) % n) + n) % n) }, [n])

  // vrti se samo dok je galerija na ekranu i kartica preglednika vidljiva
  useEffect(() => {
    const el = rootRef.current
    if (!el || !autoplay) return
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.35 })
    io.observe(el)
    const vis = () => setPageVisible(!document.hidden)
    document.addEventListener('visibilitychange', vis)
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis) }
  }, [autoplay])

  // svaki pomak (i ručni) ponovno pokreće odbrojavanje
  useEffect(() => {
    if (!autoplay || n < 2 || dragging || held.hover || held.focus || !onScreen || !pageVisible) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setTimeout(() => go(1), autoplay)
    return () => clearTimeout(t)
  }, [autoplay, n, dragging, held, onScreen, pageVisible, active, go])

  // razmak između kartica u px (isti omjer kao --gs / --gw u CSS-u)
  const spacing = () => {
    const cw = stageRef.current?.querySelector<HTMLElement>('.gl-card')?.offsetWidth ?? 600
    return cw * (window.innerWidth <= 768 ? 62 / 82 : 0.66)
  }

  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, locked: null }
  }
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const s = start.current
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x, dy = e.clientY - s.y
    if (!s.locked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
      s.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (s.locked === 'x') { e.currentTarget.setPointerCapture(e.pointerId); setDragging(true) }
    }
    if (s.locked !== 'x') return
    s.moved = true
    setDrag(Math.max(-1.6, Math.min(1.6, -dx / spacing())))
  }
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const s = start.current
    start.current = null
    if (!s || s.id !== e.pointerId) return
    if (s.locked === 'x') {
      const frac = drag
      const steps = Math.abs(frac) < 0.12 ? 0 : (frac > 0 ? Math.max(1, Math.round(frac)) : Math.min(-1, Math.round(frac)))
      if (steps) go(steps)
    }
    setDrag(0)
    setDragging(false)
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
  }

  // miš nad galerijom i fokus s tipkovnice (dodir i klik ne: galerija bi stala nakon prvog povlačenja)
  const hover = (on: boolean) => (e: RPointerEvent) => { if (e.pointerType === 'mouse') setHeld(h => ({ ...h, hover: on })) }
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHeld(h => ({ ...h, focus: false }))
  }

  // položaj svake kartice u odnosu na aktivnu, omotan u [-n/2, n/2)
  const pos = active + drag
  const ds = slides.map((_, i) => {
    let d = (i - pos) % n
    if (d < -n / 2) d += n
    if (d >= n / 2) d -= n
    return d
  })
  useEffect(() => { lastD.current = ds })

  return (
    <div ref={rootRef} className="gl"
      onPointerEnter={hover(true)} onPointerLeave={hover(false)}
      onFocus={e => { if ((e.target as HTMLElement).matches(':focus-visible')) setHeld(h => ({ ...h, focus: true })) }} onBlur={onBlur}>
      <div
        ref={stageRef}
        className={'gl-stage' + (dragging ? ' is-dragging' : '')}
        role="group" aria-roledescription="carousel" aria-label={`${labels.of} ${n}`}
        tabIndex={0} onKeyDown={onKey}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      >
        {slides.map((s, i) => {
          const d = ds[i]
          const ad = Math.abs(d)
          const jumped = lastD.current[i] !== undefined && Math.abs(lastD.current[i] - d) > n / 2
          const style = {
            '--d': d,
            '--ry': `${Math.max(-50, Math.min(50, -d * 34))}deg`,
            '--z': `${-Math.min(ad, 3) * 170}px`,
            '--sc': 1 - Math.min(ad, 3) * 0.05,
            '--dim': Math.min(ad, 2) * 0.36,
            opacity: ad > 2.5 ? 0 : 1,
            zIndex: 100 - Math.round(ad * 10),
            transition: dragging || jumped ? 'opacity 0.4s ease' : undefined,
          } as CSSProperties
          return (
            <div key={s.src} className={'gl-card' + (ad < 0.5 ? ' is-active' : '')} style={style}
              aria-hidden={ad >= 0.5}
              onClick={() => { if (!dragging && ad >= 0.5 && ad <= 2.5) go(Math.round(d)) }}>
              <Image src={s.src} alt={s.alt} fill quality={65} draggable={false}
                sizes="(max-width: 768px) 82vw, 46vw" style={{ objectFit: 'cover' }} />
              <span className="gl-shade" />
              <span className="gl-no">{String(i + 1).padStart(2, '0')}</span>
            </div>
          )
        })}
      </div>

      {/* strelice u sredini ispod slike; na mobitelu crtice i "povuci" (listanje prstom) */}
      <div className="gl-ctrl" style={n === 0 ? { visibility: 'hidden' } : undefined}>
        <button type="button" className="gl-btn" onClick={() => go(-1)} aria-label={labels.prev}><ArrowLeft size={18} strokeWidth={2} /></button>
        <div className="gl-count" aria-hidden>
          <span>{String(active + 1).padStart(2, '0')}</span>
          <i />
          <span>{String(n).padStart(2, '0')}</span>
        </div>
        <button type="button" className="gl-btn" onClick={() => go(1)} aria-label={labels.next}><ArrowRight size={18} strokeWidth={2} /></button>
        <div className="gl-dots" aria-hidden>
          {slides.map((_, i) => <b key={i} className={i === active ? 'on' : ''} />)}
        </div>
        <div className="gl-hint" aria-hidden>← {labels.hint} →</div>
      </div>

      <style>{`
        .gl { position: relative; }
        .gl-stage {
          /* širina aktivne slike prati i visinu ekrana, da tekst + galerija stanu u okvir */
          --gw: clamp(380px, min(46vw, calc((100svh - 560px) * 1.5)), 640px); --gs: calc(var(--gw) * 0.66);
          position: relative; height: calc(var(--gw) * 0.667 + 24px);
          perspective: 1600px; perspective-origin: 50% 50%;
          touch-action: pan-y; user-select: none; -webkit-user-select: none; cursor: grab;
          outline: none;
        }
        .gl-stage.is-dragging { cursor: grabbing; }
        .gl-stage:focus-visible { outline: 1px solid rgba(255,255,255,0.5) !important; outline-offset: 8px; }
        .gl-card {
          position: absolute; left: 50%; top: 50%;
          width: var(--gw); aspect-ratio: 3 / 2;
          transform: translate(-50%, -50%) translateX(calc(var(--d) * var(--gs))) translateZ(var(--z)) rotateY(var(--ry)) scale(var(--sc));
          transition: transform 0.75s cubic-bezier(0.16,1,0.3,1), opacity 0.5s ease;
          background: #161616; overflow: hidden;
          border: 1px solid rgba(255,255,255,0.14);
          box-shadow: 0 50px 80px -40px rgba(0,0,0,1);
          will-change: transform;
          cursor: pointer;
        }
        .gl-card.is-active { cursor: inherit; border-color: rgba(255,255,255,0.32); }
        .gl-card img { pointer-events: none; -webkit-user-drag: none; }
        .gl-shade { position: absolute; inset: 0; background: #000; opacity: var(--dim); transition: opacity 0.6s ease; pointer-events: none; }
        .gl-no { position: absolute; left: 14px; top: 12px; font-family: var(--fd); font-weight: 700; font-size: 0.8rem; letter-spacing: 0.12em; color: #fff; text-shadow: 0 1px 8px rgba(0,0,0,0.6); }

        .gl-ctrl { display: flex; align-items: center; justify-content: center; gap: 18px; margin-top: clamp(16px, 2.6vh, 30px); }
        .gl-count { display: flex; align-items: center; gap: 10px; min-width: 104px; justify-content: center; font-family: var(--fd); font-weight: 600; font-size: 0.95rem; letter-spacing: 0.08em; color: rgba(255,255,255,0.45); font-variant-numeric: tabular-nums; }
        .gl-count span:first-child { color: #fff; }
        .gl-count i { width: 28px; height: 1px; background: rgba(255,255,255,0.3); }
        .gl-dots { display: none; gap: 6px; }
        .gl-dots b { width: 6px; height: 2px; background: rgba(255,255,255,0.3); transition: width 0.4s cubic-bezier(0.16,1,0.3,1), background 0.3s; }
        .gl-dots b.on { width: 22px; background: #fff; }
        .gl-btn { width: 54px; height: 54px; display: inline-flex; align-items: center; justify-content: center; background: transparent; color: #fff; border: 1px solid rgba(255,255,255,0.3); cursor: pointer; transition: background 0.25s, color 0.25s, border-color 0.25s; }
        .gl-btn:hover { background: #fff; color: #000; border-color: #fff; }
        .gl-hint { display: none; font-size: 0.6rem; font-weight: 700; letter-spacing: 0.24em; color: var(--s-mute); }

        @media (max-width: 768px) {
          .gl-stage { --gw: 82vw; --gs: 62vw; height: calc(82vw * 0.667 + 24px); perspective: 1000px; }
          .gl-ctrl { flex-direction: column; gap: 12px; margin-top: 14px; }
          .gl-btn, .gl-count { display: none; }
          .gl-dots { display: flex; }
          .gl-hint { display: block; }
        }
        @media (prefers-reduced-motion: reduce) {
          .gl-card { transition: opacity 0.2s ease; }
        }
      `}</style>
    </div>
  )
}
