'use client'
import * as Popover from '@radix-ui/react-popover'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'

/**
 * Polje za datum u stilu panela, umjesto <input type="date">: nativni kalendar crta
 * preglednik (engleski, nedjelja prva, ne prati tokene) i ne može se stilizirati.
 * value / onChange kao kod nativnog polja: 'YYYY-MM-DD' ili ''.
 * Kalendar ide kroz portal u najbliži panel (.tp / .lwl-admin-os / .lwl-panel), pa nasljeđuje tokene.
 */

const MONTHS = ['Siječanj', 'Veljača', 'Ožujak', 'Travanj', 'Svibanj', 'Lipanj', 'Srpanj', 'Kolovoz', 'Rujan', 'Listopad', 'Studeni', 'Prosinac']
const MONTHS_GEN = ['siječnja', 'veljače', 'ožujka', 'travnja', 'svibnja', 'lipnja', 'srpnja', 'kolovoza', 'rujna', 'listopada', 'studenoga', 'prosinca']
const WEEKDAYS = ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned']

/** m je 0–11 */
type Ymd = { y: number; m: number; d: number }

const pad = (n: number) => String(n).padStart(2, '0')
const toIso = (x: Ymd) => `${x.y}-${pad(x.m + 1)}-${pad(x.d)}`
const fromDate = (dt: Date): Ymd => ({ y: dt.getFullYear(), m: dt.getMonth(), d: dt.getDate() })
const sameDay = (a: Ymd | null, b: Ymd | null) => !!a && !!b && a.y === b.y && a.m === b.m && a.d === b.d
const addDays = (x: Ymd, n: number) => fromDate(new Date(x.y, x.m, x.d + n))
/** isti dan u drugom mjesecu; 31. u mjesecu od 30 dana postaje 30. */
const addMonths = (x: Ymd, n: number): Ymd => {
  const first = new Date(x.y, x.m + n, 1)
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return { y: first.getFullYear(), m: first.getMonth(), d: Math.min(x.d, last) }
}
/** 0 = ponedjeljak */
const weekdayOf = (x: Ymd) => (new Date(x.y, x.m, x.d).getDay() + 6) % 7

function parseIso(s: string | null | undefined): Ymd | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? '')
  return m ? { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) } : null
}

/** '2026-12-19' → '19. 12. 2026.' */
export const formatDateHr = (iso: string): string => {
  const x = parseIso(iso)
  return x ? `${x.d}. ${x.m + 1}. ${x.y}.` : ''
}

export function DateField({ value, onChange, id, ariaLabel, placeholder = 'Odaberi datum' }: {
  value: string
  onChange: (iso: string) => void
  id?: string
  /** kad polje nema <label htmlFor> */
  ariaLabel?: string
  placeholder?: string
}) {
  const selected = parseIso(value)
  const [open, setOpen] = useState(false)
  const [host, setHost] = useState<HTMLElement | null>(null)
  const [cursor, setCursor] = useState<Ymd>(() => selected ?? fromDate(new Date()))
  const grid = useRef<HTMLDivElement>(null)
  const refocus = useRef(false)

  const triggerRef = useCallback((el: HTMLButtonElement | null) => {
    if (el) setHost(el.closest<HTMLElement>('.tp, .lwl-admin-os, .lwl-panel'))
  }, [])

  const focusCursor = () => grid.current?.querySelector<HTMLButtonElement>('[data-cursor]')?.focus()

  // tipkovnica: fokus prati kursor i kad prijeđe u drugi mjesec
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    focusCursor()
  }, [cursor])

  const onOpenChange = (o: boolean) => {
    if (o) setCursor(parseIso(value) ?? fromDate(new Date()))
    setOpen(o)
  }

  const today = fromDate(new Date())
  // uvijek 6 redova, da visina kalendara ne skače između mjeseci
  const cells = useMemo(() => {
    const lead = weekdayOf({ y: cursor.y, m: cursor.m, d: 1 })
    return Array.from({ length: 42 }, (_, i) => fromDate(new Date(cursor.y, cursor.m, 1 - lead + i)))
  }, [cursor.y, cursor.m])

  const pick = (iso: string) => { onChange(iso); setOpen(false) }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const moves: Record<string, () => Ymd> = {
      ArrowLeft: () => addDays(cursor, -1),
      ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -7),
      ArrowDown: () => addDays(cursor, 7),
      PageUp: () => addMonths(cursor, -1),
      PageDown: () => addMonths(cursor, 1),
      Home: () => addDays(cursor, -weekdayOf(cursor)),
      End: () => addDays(cursor, 6 - weekdayOf(cursor)),
    }
    const go = moves[e.key]
    if (!go) return
    e.preventDefault()
    refocus.current = true
    setCursor(go())
  }

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <button ref={triggerRef} id={id} type="button" className="ui-date" aria-label={ariaLabel}>
          <CalendarDays size={14} aria-hidden />
          {selected ? <span>{formatDateHr(value)}</span> : <span className="ph">{placeholder}</span>}
        </button>
      </Popover.Trigger>
      <Popover.Portal container={host}>
        <Popover.Content className="ui-pop ui-cal" side="bottom" align="start" sideOffset={6} collisionPadding={12}
          onOpenAutoFocus={e => { e.preventDefault(); focusCursor() }}>
          <div className="ui-cal-h">
            <button type="button" className="ui-cal-nav" onClick={() => setCursor(c => addMonths(c, -1))} aria-label="Prethodni mjesec"><ChevronLeft size={15} /></button>
            <span className="ui-cal-t" aria-live="polite">{MONTHS[cursor.m]} {cursor.y}</span>
            <button type="button" className="ui-cal-nav" onClick={() => setCursor(c => addMonths(c, 1))} aria-label="Idući mjesec"><ChevronRight size={15} /></button>
          </div>
          <div className="ui-cal-g" ref={grid} onKeyDown={onKeyDown}>
            {WEEKDAYS.map(d => <span key={d} className="ui-cal-wd" aria-hidden>{d}</span>)}
            {cells.map(c => {
              const isCursor = sameDay(c, cursor)
              const isSel = sameDay(c, selected)
              const isToday = sameDay(c, today)
              return (
                <button key={toIso(c)} type="button" tabIndex={isCursor ? 0 : -1} data-cursor={isCursor ? '' : undefined}
                  className={'ui-cal-d' + (c.m !== cursor.m ? ' out' : '') + (isSel ? ' sel' : '') + (isToday ? ' now' : '')}
                  aria-pressed={isSel} aria-current={isToday ? 'date' : undefined}
                  aria-label={`${c.d}. ${MONTHS_GEN[c.m]} ${c.y}.${isToday ? ' (danas)' : ''}`}
                  onClick={() => pick(toIso(c))}>{c.d}</button>
              )
            })}
          </div>
          <div className="ui-cal-f">
            <button type="button" className="ui-cal-btn" onClick={() => pick(toIso(today))}>Danas</button>
            {value && <button type="button" className="ui-cal-btn" onClick={() => pick('')}>Očisti</button>}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
