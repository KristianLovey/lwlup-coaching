'use client'
import { useEffect, useRef, useState } from 'react'

/**
 * Znak iz logotipa LWL UP (dva preklopljena romba), bez natpisa.
 * Geometrija je izmjerena s public/slike/logo.png.
 *
 * Animacija: oba romba se iscrtaju jednim kontinuiranim potezom. Uz `glow` iza
 * znaka su zamućene kopije u boji naglaska koje se upale i polako "dišu"
 * (animira se samo opacity, pa je jeftino). Sve je CSS; bez animacije za
 * prefers-reduced-motion, a html[data-perf] gasi i sjaj (blur je skup).
 *
 * Glatkoća: stroke-dashoffset se crta na glavnoj niti, pa bi zapinjao dok se
 * stranica još pokreće (hidracija, fontovi). Zato potez kreće tek kad je
 * preglednik slobodan (requestIdleCallback, najkasnije za 0,7 s; klasa
 * lm--go), a znak ima vlastiti sloj pa se u svakom kadru iscrtava samo on.
 *
 * Putanje počinju na sredini brida, ne u vrhu: tamo gdje se crtkana linija
 * zatvara inače ostane urez u vrhu romba.
 */
const A = 'M81.5 124 L137 28 L248 220 L137 331 L26 220 Z'
const B = 'M165.5 124 L221 28 L332 220 L221 331 L110 220 Z'

// Kao na logotipu: rombovi se samo preklapaju, linije su neprekinute (bez prijelaza preko/ispod).
const VIEWBOX = '8 14 344 332'

type IdleWin = Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }

export default function LogoMark({ className, static: isStatic, glow, onDrawn }: {
  className?: string; static?: boolean; glow?: boolean
  /** javlja kad je znak iscrtan (naslovnica tada pali pozadinu); bez animacije odmah */
  onDrawn?: () => void
}) {
  const [go, setGo] = useState(false)
  const drawnRef = useRef(onDrawn)
  drawnRef.current = onDrawn
  const done = useRef(false)
  const drawn = () => { if (!done.current) { done.current = true; drawnRef.current?.() } }

  // Bez animacije (statičan znak, smanjeno kretanje, data-perf) znak je odmah gotov.
  useEffect(() => {
    if (isStatic || window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-perf')) drawn()
  }, [isStatic])
  // Rezerva ako animationend ne stigne (kartica u pozadini i sl.)
  useEffect(() => {
    if (!go) return
    const t = window.setTimeout(drawn, 2700)
    return () => clearTimeout(t)
  }, [go])

  useEffect(() => {
    if (isStatic) return
    const w = window as IdleWin
    let idle = 0, raf = 0
    const fire = () => { raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => setGo(true)) }) }
    const t = window.setTimeout(fire, 700)
    if (w.requestIdleCallback) idle = w.requestIdleCallback(() => { clearTimeout(t); fire() }, { timeout: 700 })
    return () => { clearTimeout(t); cancelAnimationFrame(raf); if (idle) w.cancelIdleCallback?.(idle) }
  }, [isStatic])
  const goCls = go ? ' lm--go' : ''

  const mark = (
    <svg className={`lm${isStatic ? ' lm--static' : goCls}${!glow && className ? ' ' + className : ''}`} viewBox={VIEWBOX} fill="none" aria-hidden focusable="false">
      <g strokeWidth="12.5" strokeLinejoin="miter" strokeMiterlimit="10">
        <path className="lm-path lm-a" d={A} stroke="#fff" pathLength={100} />
        <path className="lm-path lm-b" d={B} stroke="#fff" pathLength={100} onAnimationEnd={drawn} />
      </g>
      <style>{`
        /* Jedan kontinuirani potez: oba romba se crtaju gotovo zajedno istom krivuljom. */
        .lm { display: block; overflow: visible; position: relative; }
        .lm:not(.lm--static) { will-change: transform; }
        .lm .lm-path { stroke-dasharray: 100 100; stroke-dashoffset: 100; }
        .lm.lm--go .lm-path { animation: lmDraw 2.2s cubic-bezier(0.55, 0.05, 0.2, 1) forwards; }
        .lm.lm--go .lm-b { animation-delay: 0.2s; }
        .lm--static .lm-path { stroke-dasharray: none; stroke-dashoffset: 0; animation: none; }
        @keyframes lmDraw  { to { stroke-dashoffset: 0; } }
        @media (prefers-reduced-motion: reduce) {
          .lm .lm-path { stroke-dasharray: none; stroke-dashoffset: 0; animation: none; }
        }
        html[data-perf] .lm .lm-path { stroke-dasharray: none !important; stroke-dashoffset: 0 !important; }
      `}</style>
    </svg>
  )
  if (!glow) return mark

  return (
    <span className={`lm-wrap${goCls}${className ? ' ' + className : ''}`}>
      {/* Sjaj: široka ljubičasta i uska svijetla kopija. NE iscrtavaju se zajedno sa
          znakom (blur bi se preračunavao u svakom kadru i animacija bi trzala),
          nego se samo upale prozirnošću dok se potez završava. */}
      <svg className="lm-glow lm-glow--wide" viewBox={VIEWBOX} fill="none" aria-hidden focusable="false">
        <g strokeWidth="18" stroke="var(--s-accent, #9b5cff)" strokeLinejoin="miter">
          <path d={A} /><path d={B} />
        </g>
      </svg>
      <svg className="lm-glow lm-glow--tight" viewBox={VIEWBOX} fill="none" aria-hidden focusable="false">
        <g strokeWidth="13" stroke="#e4d4ff" strokeLinejoin="miter">
          <path d={A} /><path d={B} />
        </g>
      </svg>
      {mark}
      <style>{`
        .lm-wrap { display: block; position: relative; }
        .lm-wrap > .lm { width: 100%; height: auto; }
        .lm-glow { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; opacity: 0; will-change: opacity; }
        .lm-glow--wide { filter: blur(28px); }
        .lm-glow--tight { filter: blur(8px); }
        .lm--go > .lm-glow--wide { animation: lmGlowIn 1.8s ease-out 0.95s forwards, lmBreathe 5s ease-in-out 2.75s infinite; }
        .lm--go > .lm-glow--tight { animation: lmGlowInT 1.4s ease-out 1.35s forwards; }
        @keyframes lmGlowIn  { to { opacity: 0.9; } }
        @keyframes lmGlowInT { to { opacity: 0.45; } }
        @keyframes lmBreathe { 0%, 100% { opacity: 0.9; } 50% { opacity: 0.55; } }
        @media (prefers-reduced-motion: reduce) {
          .lm-glow--wide, .lm--go > .lm-glow--wide { animation: none; opacity: 0.8; }
          .lm-glow--tight, .lm--go > .lm-glow--tight { animation: none; opacity: 0.45; }
        }
        html[data-perf] .lm-glow { display: none; }
      `}</style>
    </span>
  )
}
