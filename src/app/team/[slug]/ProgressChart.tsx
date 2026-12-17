'use client'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useLanguage } from '@/context/LanguageContext'

export type Point = { id: string; date: string; value: number; meet: string; pr: boolean }

const ms = (date: string) => new Date(date + 'T00:00:00').getTime()
const DAY = 86_400_000

/** Okrugli koraci osi (1, 2, 2.5, 5 × 10ⁿ), otprilike n podjela. */
function ticks(min: number, max: number, n: number): number[] {
  const raw = (max - min || Math.max(max * 0.1, 1)) / n
  const p = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find(k => k * p >= raw) ?? 10) * p
  const out: number[] = []
  for (let v = Math.floor(min / step) * step; v < max + step; v += step) out.push(Math.round(v * 100) / 100)
  return out
}

/**
 * Progres jedne discipline kroz vrijeme. Vodoravna os je stvarno vrijeme (pauza
 * od dvije godine izgleda kao pauza), točke su natjecanja, puna točka je osobni
 * rekord. Iste vrijednosti su i u popisu natjecanja ispod, pa graf ništa ne skriva.
 */
export default function ProgressChart({ points, unit, fmt }: { points: Point[]; unit: string; fmt: (v: number) => string }) {
  const { t, lang } = useLanguage()
  const locale = lang === 'en' ? 'en-GB' : 'hr-HR'
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(1100)
  const [at, setAt] = useState<number | null>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const small = w < 560
  const h = small ? 250 : 310
  const m = { t: 34, r: small ? 18 : 30, b: 34, l: small ? 36 : 52 }
  const iw = w - m.l - m.r, ih = h - m.t - m.b

  const times = points.map(p => ms(p.date))
  const t0 = times[0], t1 = times[times.length - 1]
  // svi nastupi istog dana: bez dijeljenja s nulom
  const pad = Math.max((t1 - t0) * 0.025, 12 * DAY)
  const x = (time: number) => m.l + ((time - t0 + pad) / (t1 - t0 + 2 * pad)) * iw
  const vals = points.map(p => p.value)
  const yt = ticks(Math.min(...vals), Math.max(...vals), small ? 3 : 4)
  const y0 = yt[0], y1 = yt[yt.length - 1]
  const y = (v: number) => m.t + ih - ((v - y0) / (y1 - y0)) * ih

  // godine na osi; kad ih je puno, svaka druga/treća
  const ya = new Date(t0).getFullYear(), yb = new Date(t1).getFullYear()
  const every = Math.ceil((yb - ya) / (small ? 4 : 10)) || 1
  const years: number[] = []
  for (let v = yb; v > ya; v -= every) years.unshift(v)
  const monthly = years.length < 2 // kratak raspon: datumi prvog i zadnjeg nastupa umjesto godina
  const short = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(locale, { month: 'short', year: 'numeric' })

  const pts = points.map((p, i) => ({ ...p, x: x(times[i]), y: y(p.value) }))
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const area = `${line} L${pts[pts.length - 1].x.toFixed(1)} ${m.t + ih} L${pts[0].x.toFixed(1)} ${m.t + ih} Z`
  const top = vals.lastIndexOf(Math.max(...vals))
  const last = pts.length - 1
  // natpisi samo na rekordu i zadnjem nastupu (ako se ne preklapaju)
  const named = Math.abs(pts[top].x - pts[last].x) > 64 ? [top, last] : [top]

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left
    let best = 0
    pts.forEach((p, i) => { if (Math.abs(p.x - px) < Math.abs(pts[best].x - px)) best = i })
    setAt(best)
  }
  const onKey = (e: KeyboardEvent) => {
    const go = { ArrowLeft: (at ?? pts.length) - 1, ArrowRight: (at ?? -1) + 1, Home: 0, End: last }[e.key]
    if (go == null) { if (e.key === 'Escape') setAt(null); return }
    e.preventDefault()
    setAt(Math.max(0, Math.min(last, go)))
  }

  const cur = at != null ? pts[at] : null
  const anchor = (px: number) => (px > w - 60 ? 'end' : px < m.l + 30 ? 'start' : 'middle')

  return (
    <div ref={box} className="pc" style={{ height: h }} tabIndex={0} role="group" aria-label={t('lf.prog.aria')}
      onPointerMove={pick} onPointerDown={pick}
      onPointerLeave={e => { if (e.pointerType === 'mouse') setAt(null) }}
      onKeyDown={onKey} onBlur={() => setAt(null)}>
      <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
        <defs>
          <linearGradient id="pc-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--s-accent)" stopOpacity="0.2" />
            <stop offset="1" stopColor="var(--s-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {yt.map(v => (
          <g key={v}>
            <line x1={m.l} x2={w - m.r} y1={y(v)} y2={y(v)} className="pc-grid" />
            <text x={m.l - 10} y={y(v) + 4} textAnchor="end" className="pc-tick">{fmt(v)}</text>
          </g>
        ))}
        {monthly ? (
          <>
            <text x={pts[0].x} y={h - 8} textAnchor={anchor(pts[0].x)} className="pc-tick">{short(pts[0].date)}</text>
            {pts[last].x - pts[0].x > 150 && <text x={pts[last].x} y={h - 8} textAnchor={anchor(pts[last].x)} className="pc-tick">{short(pts[last].date)}</text>}
          </>
        ) : years.map(v => {
          const px = x(new Date(v, 0, 1).getTime())
          return (
            <g key={v}>
              <line x1={px} x2={px} y1={m.t + ih} y2={m.t + ih + 6} className="pc-grid" />
              <text x={px} y={h - 8} textAnchor="middle" className="pc-tick">{v}</text>
            </g>
          )
        })}

        <path d={area} fill="url(#pc-fill)" className="pc-area" />
        <path d={line} pathLength={1} className="pc-line" />
        {cur && <line x1={cur.x} x2={cur.x} y1={m.t - 8} y2={m.t + ih} className="pc-cross" />}
        {pts.map((p, i) => (
          <circle key={p.id} cx={p.x} cy={p.y} r={i === at ? 7 : p.pr ? 5 : 4} className={'pc-dot' + (p.pr ? ' pc-dot--pr' : '')} />
        ))}
        {!cur && named.map(i => (
          <text key={i} x={pts[i].x} y={pts[i].y - 14} textAnchor={anchor(pts[i].x)} className="pc-label">{fmt(pts[i].value)}</text>
        ))}
      </svg>

      <div className="pc-tip-live" aria-live="polite">
        {cur && (
          <div className="pc-tip" style={{
            left: Math.max(4, Math.min(w - 224, cur.x > w / 2 ? cur.x - 236 : cur.x + 16)),
            top: Math.max(0, Math.min(h - 130, cur.y - 60)),
          }}>
            <b>{fmt(cur.value)}<small>{unit}</small></b>
            <span className="pc-tip-m">{cur.meet}</span>
            <span className="pc-tip-d">{new Date(cur.date + 'T00:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
            {cur.pr && <span className="pc-tip-pr"><i />{t('lf.prog.pr')}</span>}
          </div>
        )}
      </div>

      <style>{`
        .pc { position: relative; width: 100%; touch-action: pan-y; cursor: crosshair; }
        .pc svg { display: block; overflow: visible; }
        .pc-grid { stroke: var(--s-line); stroke-width: 1; }
        .pc-tick { fill: var(--s-mute); font-family: var(--fm); font-size: 11px; font-weight: 600; font-variant-numeric: tabular-nums; }
        .pc-line { fill: none; stroke: var(--s-accent); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
        .pc-cross { stroke: var(--s-line-3); stroke-width: 1; }
        .pc-dot { fill: var(--s-card); stroke: var(--s-accent); stroke-width: 2; transition: r 0.15s; }
        .pc-dot--pr { fill: var(--s-accent); stroke: var(--s-card); }
        .pc-label { fill: #fff; font-family: var(--fd); font-weight: 700; font-size: 17px; font-variant-numeric: tabular-nums; paint-order: stroke; stroke: var(--s-card); stroke-width: 4px; stroke-linejoin: round; }
        .pc-tip { position: absolute; z-index: 2; width: 220px; pointer-events: none; display: flex; flex-direction: column; gap: 4px; padding: 12px 14px; background: #0a0a0a; border: 1px solid var(--s-line-3); border-left: 2px solid var(--s-accent); }
        .pc-tip b { font-family: var(--fd); font-weight: 700; font-size: 1.6rem; line-height: 1; color: #fff; font-variant-numeric: tabular-nums; }
        .pc-tip small { margin-left: 4px; font-family: var(--fm); font-size: 0.7rem; color: var(--s-mute); }
        .pc-tip-m { margin-top: 4px; font-size: 0.8rem; font-weight: 600; line-height: 1.35; color: #fff; }
        .pc-tip-d { font-size: 0.74rem; color: var(--s-mute); }
        .pc-tip-pr { display: inline-flex; align-items: center; gap: 7px; margin-top: 2px; font-size: 0.72rem; font-weight: 700; color: #fff; }
        .pc-tip-pr i { width: 8px; height: 8px; border-radius: 50%; background: var(--s-accent); }
        @media (prefers-reduced-motion: no-preference) {
          .s-in .pc-line { stroke-dasharray: 1; animation: pcDraw 1.1s var(--s-ease) both; }
          .s-in .pc-area { animation: pcIn 0.9s ease 0.3s both; }
        }
        @keyframes pcDraw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
        @keyframes pcIn { from { opacity: 0; } to { opacity: 1; } }
      `}</style>
    </div>
  )
}
