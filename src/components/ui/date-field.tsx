'use client'
import * as Popover from '@radix-ui/react-popover'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
// i ovdje, ne samo u UiHosts: javne stranice (upitnik) nemaju UiHosts
import './ui.css'

/**
 * Polje za datum umjesto <input type="date">: nativni kalendar crta preglednik
 * (engleski, nedjelja prva, ne prati tokene) i ne može se stilizirati.
 * value / onChange kao kod nativnog polja: 'YYYY-MM-DD' ili ''.
 *
 * Kalendar ide kroz portal u najbliži panel (.tp / .lwl-admin-os / .lwl-panel), pa
 * nasljeđuje tokene; izvan panela ide u body (tokeni --t-* su na :root).
 * Klik na naslov mijenja prikaz: dani → mjeseci → godine (npr. datum rođenja).
 * tone="public": oštri rubovi i Inter, za javne stranice (upitnik).
 */

const MONTHS = ['Siječanj', 'Veljača', 'Ožujak', 'Travanj', 'Svibanj', 'Lipanj', 'Srpanj', 'Kolovoz', 'Rujan', 'Listopad', 'Studeni', 'Prosinac']
const MONTHS_SHORT = ['Sij', 'Velj', 'Ožu', 'Tra', 'Svi', 'Lip', 'Srp', 'Kol', 'Ruj', 'Lis', 'Stu', 'Pro']
const MONTHS_GEN = ['siječnja', 'veljače', 'ožujka', 'travnja', 'svibnja', 'lipnja', 'srpnja', 'kolovoza', 'rujna', 'listopada', 'studenoga', 'prosinca']
const WEEKDAYS = ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned']
const YEARS_PER_PAGE = 12

/** m je 0–11 */
type Ymd = { y: number; m: number; d: number }
type View = 'days' | 'months' | 'years'

const pad = (n: number) => String(n).padStart(2, '0')
const toIso = (x: Ymd) => `${x.y}-${pad(x.m + 1)}-${pad(x.d)}`
const fromDate = (dt: Date): Ymd => ({ y: dt.getFullYear(), m: dt.getMonth(), d: dt.getDate() })
const sameDay = (a: Ymd | null, b: Ymd | null) => !!a && !!b && a.y === b.y && a.m === b.m && a.d === b.d
const addDays = (x: Ymd, n: number) => fromDate(new Date(x.y, x.m, x.d + n))
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate()
/** isti dan u drugom mjesecu; 31. u mjesecu od 30 dana postaje 30. */
const addMonths = (x: Ymd, n: number): Ymd => {
  const first = new Date(x.y, x.m + n, 1)
  return { y: first.getFullYear(), m: first.getMonth(), d: Math.min(x.d, daysIn(first.getFullYear(), first.getMonth())) }
}
/** 0 = ponedjeljak */
const weekdayOf = (x: Ymd) => (new Date(x.y, x.m, x.d).getDay() + 6) % 7
const key = (x: Ymd) => x.y * 10000 + x.m * 100 + x.d

function parseIso(s: string | null | undefined): Ymd | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? '')
  return m ? { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null
}

/** '2026-12-19' → '19. 12. 2026.' */
export const formatDateHr = (iso: string): string => {
  const x = parseIso(iso)
  return x ? `${x.d}. ${x.m + 1}. ${x.y}.` : ''
}

export function DateField({ value, onChange, id, ariaLabel, placeholder = 'Odaberi datum', min, max, className, tone, startView = 'days', defaultMonth }: {
  value: string
  onChange: (iso: string) => void
  id?: string
  /** kad polje nema <label htmlFor> */
  ariaLabel?: string
  placeholder?: string
  /** 'YYYY-MM-DD'; ostalo se zanemaruje */
  min?: string
  max?: string
  /** dodatna klasa okidača (npr. stil polja okolnog obrasca) */
  className?: string
  tone?: 'public'
  /** prikaz pri otvaranju praznog polja; npr. 'years' za datum rođenja */
  startView?: View
  /** mjesec koji se prikaže kad polje nema vrijednost ('YYYY-MM-DD'), zadano danas */
  defaultMonth?: string
}) {
  const selected = parseIso(value)
  const lo = parseIso(min)
  const hi = parseIso(max)
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<View>('days')
  const [host, setHost] = useState<HTMLElement | null>(null)
  const [cursor, setCursor] = useState<Ymd>(() => selected ?? parseIso(defaultMonth) ?? fromDate(new Date()))
  const body = useRef<HTMLDivElement>(null)
  const refocus = useRef(false)

  const triggerRef = useCallback((el: HTMLButtonElement | null) => {
    if (el) setHost(el.closest<HTMLElement>('.tp, .lwl-admin-os, .lwl-panel'))
  }, [])

  const focusCurrent = () => body.current?.querySelector<HTMLButtonElement>('[data-cursor]')?.focus()

  // tipkovnica i promjena prikaza: fokus ide na trenutni dan / mjesec / godinu
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    focusCurrent()
  }, [cursor, view])

  const onOpenChange = (o: boolean) => {
    if (o) {
      const sel = parseIso(value)
      setCursor(sel ?? parseIso(defaultMonth) ?? fromDate(new Date()))
      setView(sel ? 'days' : startView)
    }
    setOpen(o)
  }

  const outside = (x: Ymd) => (lo != null && key(x) < key(lo)) || (hi != null && key(x) > key(hi))
  const monthOutside = (y: number, m: number) =>
    (lo != null && y * 100 + m < lo.y * 100 + lo.m) || (hi != null && y * 100 + m > hi.y * 100 + hi.m)
  const yearOutside = (y: number) => (lo != null && y < lo.y) || (hi != null && y > hi.y)

  const today = fromDate(new Date())
  // uvijek 6 redova, da visina kalendara ne skače između mjeseci
  const cells = useMemo(() => {
    const lead = weekdayOf({ y: cursor.y, m: cursor.m, d: 1 })
    return Array.from({ length: 42 }, (_, i) => fromDate(new Date(cursor.y, cursor.m, 1 - lead + i)))
  }, [cursor.y, cursor.m])
  const yearStart = Math.floor(cursor.y / YEARS_PER_PAGE) * YEARS_PER_PAGE

  const pick = (iso: string) => { onChange(iso); setOpen(false) }
  const goView = (v: View) => { refocus.current = true; setView(v) }
  const step = (dir: -1 | 1) => setCursor(c => (view === 'days' ? addMonths(c, dir)
    : { ...c, y: c.y + dir * (view === 'months' ? 1 : YEARS_PER_PAGE), d: Math.min(c.d, daysIn(c.y + dir * (view === 'months' ? 1 : YEARS_PER_PAGE), c.m)) }))

  const onKeyDown = (e: React.KeyboardEvent) => {
    const cols = view === 'days' ? 7 : 3
    const moves: Record<string, () => Ymd> = view === 'days' ? {
      ArrowLeft: () => addDays(cursor, -1),
      ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -cols),
      ArrowDown: () => addDays(cursor, cols),
      PageUp: () => addMonths(cursor, -1),
      PageDown: () => addMonths(cursor, 1),
      Home: () => addDays(cursor, -weekdayOf(cursor)),
      End: () => addDays(cursor, 6 - weekdayOf(cursor)),
    } : view === 'months' ? {
      ArrowLeft: () => addMonths(cursor, -1),
      ArrowRight: () => addMonths(cursor, 1),
      ArrowUp: () => addMonths(cursor, -cols),
      ArrowDown: () => addMonths(cursor, cols),
    } : {
      ArrowLeft: () => ({ ...cursor, y: cursor.y - 1 }),
      ArrowRight: () => ({ ...cursor, y: cursor.y + 1 }),
      ArrowUp: () => ({ ...cursor, y: cursor.y - cols }),
      ArrowDown: () => ({ ...cursor, y: cursor.y + cols }),
    }
    const go = moves[e.key]
    if (!go) return
    e.preventDefault()
    const next = go()
    refocus.current = true
    setCursor({ ...next, d: Math.min(next.d, daysIn(next.y, next.m)) })
  }

  const title = view === 'days' ? `${MONTHS[cursor.m]} ${cursor.y}` : view === 'months' ? String(cursor.y) : `${yearStart} – ${yearStart + YEARS_PER_PAGE - 1}`
  const nextView: Record<View, View> = { days: 'months', months: 'years', years: 'days' }
  const navLabel = view === 'days' ? 'mjesec' : view === 'months' ? 'godina' : 'razdoblje'
  const pub = tone === 'public' ? ' is-public' : ''

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <button ref={triggerRef} id={id} type="button" className={'ui-date' + pub + (className ? ' ' + className : '')} aria-label={ariaLabel}>
          <CalendarDays size={14} aria-hidden />
          {selected ? <span>{formatDateHr(value)}</span> : <span className="ui-date-ph">{placeholder}</span>}
        </button>
      </Popover.Trigger>
      <Popover.Portal container={host}>
        <Popover.Content className={'ui-pop ui-cal' + pub} side="bottom" align="start" sideOffset={6} collisionPadding={12}
          onOpenAutoFocus={e => { e.preventDefault(); focusCurrent() }}>
          <div className="ui-cal-h">
            <button type="button" className="ui-cal-nav" onClick={() => step(-1)} aria-label={`Prethodni ${navLabel}`}><ChevronLeft size={15} /></button>
            <button type="button" className="ui-cal-t" onClick={() => goView(nextView[view])} aria-live="polite"
              title={view === 'days' ? 'Odaberi mjesec' : view === 'months' ? 'Odaberi godinu' : 'Natrag na dane'}>{title}</button>
            <button type="button" className="ui-cal-nav" onClick={() => step(1)} aria-label={`Idući ${navLabel}`}><ChevronRight size={15} /></button>
          </div>

          <div ref={body} onKeyDown={onKeyDown}>
            {view === 'days' && (
              <div className="ui-cal-g">
                {WEEKDAYS.map(d => <span key={d} className="ui-cal-wd" aria-hidden>{d}</span>)}
                {cells.map(c => {
                  const isCursor = sameDay(c, cursor)
                  const isSel = sameDay(c, selected)
                  const isToday = sameDay(c, today)
                  return (
                    <button key={toIso(c)} type="button" tabIndex={isCursor ? 0 : -1} data-cursor={isCursor ? '' : undefined}
                      className={'ui-cal-d' + (c.m !== cursor.m ? ' out' : '') + (isSel ? ' sel' : '') + (isToday ? ' now' : '')}
                      disabled={outside(c)} aria-pressed={isSel} aria-current={isToday ? 'date' : undefined}
                      aria-label={`${c.d}. ${MONTHS_GEN[c.m]} ${c.y}.${isToday ? ' (danas)' : ''}`}
                      onClick={() => pick(toIso(c))}>{c.d}</button>
                  )
                })}
              </div>
            )}
            {view === 'months' && (
              <div className="ui-cal-g3">
                {MONTHS_SHORT.map((label, m) => {
                  const isCursor = m === cursor.m
                  const isSel = !!selected && selected.y === cursor.y && selected.m === m
                  return (
                    <button key={m} type="button" tabIndex={isCursor ? 0 : -1} data-cursor={isCursor ? '' : undefined}
                      className={'ui-cal-d' + (isSel ? ' sel' : '') + (today.y === cursor.y && today.m === m ? ' now' : '')}
                      disabled={monthOutside(cursor.y, m)} aria-pressed={isSel} aria-label={`${MONTHS[m]} ${cursor.y}`}
                      onClick={() => { refocus.current = true; setCursor(c => ({ y: c.y, m, d: Math.min(c.d, daysIn(c.y, m)) })); setView('days') }}>{label}</button>
                  )
                })}
              </div>
            )}
            {view === 'years' && (
              <div className="ui-cal-g3">
                {Array.from({ length: YEARS_PER_PAGE }, (_, i) => yearStart + i).map(y => {
                  const isCursor = y === cursor.y
                  return (
                    <button key={y} type="button" tabIndex={isCursor ? 0 : -1} data-cursor={isCursor ? '' : undefined}
                      className={'ui-cal-d' + (selected?.y === y ? ' sel' : '') + (today.y === y ? ' now' : '')}
                      disabled={yearOutside(y)} aria-pressed={selected?.y === y}
                      onClick={() => { refocus.current = true; setCursor(c => ({ y, m: c.m, d: Math.min(c.d, daysIn(y, c.m)) })); setView('months') }}>{y}</button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="ui-cal-f">
            <button type="button" className="ui-cal-btn" disabled={outside(today)} onClick={() => pick(toIso(today))}>Danas</button>
            {value && <button type="button" className="ui-cal-btn" onClick={() => pick('')}>Očisti</button>}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
