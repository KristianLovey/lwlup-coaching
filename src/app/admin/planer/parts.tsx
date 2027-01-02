'use client'
// Walterovi dodaci u klasičnom editoru: serije s formulama, opis vježbe,
// tjedni volumen, prijedlozi pomoćnih, izbornik tjedna i ispis.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, Copy, Layers, Loader2, Lock, MessageSquare, MoreHorizontal, Pencil, Plus, Printer, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { ActionMenu } from '@/components/ui/action-menu'
import { Collapse } from '@/components/ui/collapse'
import {
  WEEKLY_SETS, resolveSets, rowLabels, isManual, canMakeBackoff, fmtFactor, parseKgInput, kgRangeText,
  type Lift, type Range, type SetRow, type VolumeStatus,
} from '@/lib/block-programming'
import type { Week, Workout, WorkoutExercise } from '../../training/types'
import type { AnchorCtl, AnchorKind } from '../../training/planner-slots'
import { groupLabel, volumeGroup } from './catalog'
import { itemOfWe, metaOf, impactOfWe, suggestionsForDay, weekVolumeOf, sortedDays, sortedExercises } from './classic'
import { METHOD_LABEL, PRIORITIES, calcOf, defaultK, exerciseE1rm, itemPct, type PBlock, type PExercise, type Priority } from './model'
import { addRow, type EntrySnap } from './plan-store'
import { LevelBadge, kgText, numText, parseNum } from './ui'
import { useWalterCtx } from './walter-ctx'

const LIFTS: Lift[] = ['SQ', 'BP', 'DL']

/** lazy: ne učitava sam (tjedni pregled učitava cijeli tjedan jednim upitom) */
function useEntry(we: WorkoutExercise, workout: Workout, lazy = false): EntrySnap {
  const { store } = useWalterCtx()
  const subscribe = useCallback((fn: () => void) => store.subscribe(we.id, fn), [store, we.id])
  const get = useCallback(() => store.snapshot(we.id), [store, we.id])
  const snap = useSyncExternalStore(subscribe, get, get)
  useEffect(() => {
    store.touch(we, workout)
    if (!lazy && !snap.ex && !snap.loading && !snap.error) store.ensure(we, workout)
  }, [store, snap, we, workout, lazy])
  return snap
}

/** Polje serije: tekst se drži dok je fokusirano, sprema se na blur ili Enter. */
function PlanInput({ value, onCommit, placeholder, label, className, mode = 'decimal' }: {
  value: string; onCommit: (v: string) => void; placeholder?: string; label: string; className?: string; mode?: 'decimal' | 'numeric'
}) {
  const [text, setText] = useState<string | null>(null)
  // blur čita ref, ne state: brzo tipkanje pa Tab ne smije izgubiti zadnju vrijednost
  const live = useRef<string | null>(null)
  const cancel = useRef(false)
  return (
    <input type="text" inputMode={mode} className={className} aria-label={label} placeholder={placeholder}
      value={text ?? value}
      onFocus={e => { cancel.current = false; live.current = value; setText(value); e.currentTarget.select() }}
      onChange={e => { live.current = e.target.value; setText(e.target.value) }}
      onBlur={() => { const t = live.current; live.current = null; setText(null); if (!cancel.current && t != null && t !== value) onCommit(t) }}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') { cancel.current = true; e.currentTarget.blur() }
      }} />
  )
}

// ── serije vježbe ─────────────────────────────────────────────────

export function PlanSets({ we, workout, fallback }: { we: WorkoutExercise; workout: Workout; fallback: React.ReactNode }) {
  const w = useWalterCtx()
  const snap = useEntry(we, workout)

  if (!snap.ex) {
    if (snap.error) return <div className="tp-sets"><p className="pl-note warn">Serije se nisu učitale: {snap.error}</p></div>
    return <div className="tp-sets pl-wait"><Loader2 size={13} className="os-spin" /> Učitavanje…</div>
  }
  const ex = snap.ex
  // započeta vježba: klasične serije (lifterove upisane vrijednosti)
  if (ex.locked) return <>{fallback}</>

  const flat = ex.method === 'flat'
  const res = resolveSets(ex.rows, calcOf(ex, w.settings))
  const labels = rowLabels(ex.rows, ex.method)
  const e1 = exerciseE1rm(ex, w.settings)
  const pct = itemPct(ex.item, w.settings)
  const lift = volumeGroup(ex.item.group) !== 'ACC'
  const edit = (fn: (e: PExercise) => void) => { w.store.edit(we, workout, fn) }
  const setRow = (i: number, patch: Partial<SetRow>) => edit(e => { e.rows[i] = { ...e.rows[i], ...patch } })
  // "142,5" = jedna kilaža, "140-150" = raspon (lifter vidi "140–150" i upisuje stvarnu kilažu)
  const commitKg = (i: number, text: string) => {
    const v = parseKgInput(text)
    if (v == null) setRow(i, { kg: null, kgMax: null, manual: false })
    else if (v.kgMax != null) setRow(i, { kg: v.kg, kgMax: v.kgMax, manual: true, f: null })
    else if (v.kg !== res[i]?.kg || !res[i]?.auto || res[i]?.kgMax != null) setRow(i, { kg: v.kg, kgMax: null, manual: true })
  }
  const canRemove = (i: number) => ex.rows.length > 1 && (flat || ex.rows[i].kind !== 'top' || ex.rows.filter(r => r.kind === 'top').length > 1)

  const kOn = ex.method === 'fatigue'
  const impact = impactOfWe(w.refs, workout, we)
  // "T2" → "2", "BO3" → "3"
  const nth = (label: string) => label.replace(/^\D+/, '')

  return (
    <div className="tp-sets pl-sets">
      {/* okvir vježbe: mišići, zamor, K i mogući utjecaj (Walterov planer) */}
      <dl className={'pl-info ' + (lift ? 'pl-info--4' : 'pl-info--3')}>
        <div><dt className="tp-label">Mišići</dt><dd>{ex.item.muscles || '—'}</dd></div>
        <div><dt className="tp-label">Zamor</dt><dd><LevelBadge level={ex.level} full onClick={w.openFatigue} /></dd></div>
        {/* pomoćne vježbe nemaju K (kao u Walterovom planeru); klik otvara formulu vježbe */}
        {lift && (
          <div>
            <dt className="tp-label">Koeficijent K</dt>
            <dd>
              <button type="button" className="pl-info-btn" onClick={() => w.openExerciseSettings(we, workout)} title="Formula vježbe: metoda, K i zamor">
                <b>{fmtFactor(ex.k)}</b><small>{METHOD_LABEL[ex.method]}{kOn ? '' : ' · K neaktivan'}</small><Pencil size={11} aria-hidden />
              </button>
            </dd>
          </div>
        )}
        <div>
          <dt className="tp-label">Mogući utjecaj{impact.when ? ` · ${impact.when}` : ''}</dt>
          <dd className={impact.hit ? 'hit' : ''}>{impact.hit ? impact.text : impact.when ? 'Bez očekivanog preklapanja' : 'Nema SBD treninga u iduća 3 dana'}</dd>
        </div>
      </dl>

      {/* prioritet vrijedi za cijelu vježbu: u uskom prikazu stoji jednom, iznad serija */}
      <label className="pl-pri-m">
        <span className="tp-label">Prioritet</span>
        <select className="pl-sel" value={ex.priority} onChange={e => { const p = e.target.value as Priority; edit(x => { x.priority = p }) }}>
          {PRIORITIES.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </label>

      <div className="pl-tbl-wrap">
        <table className="pl-tbl">
          <colgroup>
            <col className="c-n" /><col className="c-pri" /><col className="c-set" /><col className="c-num" /><col className="c-num" />
            <col className="c-kg" /><col className="c-btn" /><col className="c-e1" /><col /><col className="c-btn" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Prioritet</th>
              <th scope="col">Serija</th>
              <th scope="col">Pon.</th>
              <th scope="col">RPE</th>
              <th scope="col">Kg</th>
              <th scope="col"><span className="ui-sr-only">Vrati izračun</span></th>
              <th scope="col">e1RM</th>
              <th scope="col">Formula</th>
              <th scope="col"><span className="ui-sr-only">Ukloni</span></th>
            </tr>
          </thead>
          <tbody>
            {ex.rows.map((r, i) => {
              const rs = res[i]
              const isTop = r.kind === 'top'
              const custom = isManual(r) || !!r.f
              const role = flat ? `Radna ${i + 1}` : `${isTop ? 'Top set' : 'Back-off'} ${nth(labels[i])}`
              return (
                <tr key={i} className={(!flat && isTop ? 'is-top' : '') + (rs?.e1rm == null ? ' no-e1' : '')}>
                  <td className="pl-tn">{i + 1}</td>
                  <td className="a-pri">
                    <select className="pl-sel" value={ex.priority} aria-label={`Prioritet serije ${i + 1}`} title="Prioritet vrijedi za sve serije vježbe"
                      onChange={e => { const p = e.target.value as Priority; edit(x => { x.priority = p }) }}>
                      {PRIORITIES.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </select>
                  </td>
                  <td className="a-set">
                    {flat ? <span className="pl-role-t">{role}</span> : (
                      // kao u Walterovom planeru: uključen = back-off, isključen = top set
                      <button type="button" role="switch" aria-checked={!isTop} aria-label={`Back-off, serija ${i + 1}`}
                        className={'pl-sw' + (isTop ? '' : ' on')} disabled={isTop && !canMakeBackoff(ex.rows, i)}
                        title={isTop ? 'Top set · uključi za back-off' : 'Back-off · isključi za top set'}
                        onClick={() => setRow(i, isTop ? { kind: 'backoff', rpe: null } : { kind: 'top', rpe: r.rpe ?? 8 })}>
                        <span className="pl-sw-track" aria-hidden><span className="pl-sw-knob" /></span>
                        <span className="pl-role-t">{role}</span>
                      </button>
                    )}
                  </td>
                  <td className="a-reps" data-l="Pon.">
                    <PlanInput value={r.reps != null ? String(r.reps) : ''} placeholder="pon." mode="numeric" label={`Ponavljanja serije ${i + 1}`}
                      onCommit={v => { const n = parseNum(v); setRow(i, { reps: n != null && n >= 1 ? Math.round(n) : null }) }} />
                  </td>
                  <td className="a-rpe" data-l="RPE">
                    <PlanInput value={numText(r.rpe)} placeholder="—" label={`RPE serije ${i + 1}`}
                      onCommit={v => { const n = parseNum(v); setRow(i, { rpe: n != null && n >= 1 && n <= 10 ? Math.round(n * 2) / 2 : null }) }} />
                  </td>
                  <td className="a-kg" data-l="Kg">
                    <PlanInput value={kgRangeText(rs?.kg, rs?.kgMax)} placeholder="kg" label={`Kilaža serije ${i + 1} (raspon: 140-150)`}
                      className={rs?.auto ? 'auto' : rs?.kgMax != null ? 'rng' : ''} onCommit={v => commitKg(i, v)} />
                  </td>
                  <td className="a-undo">
                    <button type="button" className="pl-x" disabled={!custom} title="Vrati izračun (makni ručnu kilažu i formulu)" aria-label={`Vrati izračun serije ${i + 1}`}
                      onClick={() => setRow(i, { kg: null, kgMax: null, manual: false, f: null })}><RotateCcw size={12} /></button>
                  </td>
                  <td className="pl-e1" data-l="e1RM">{rs?.e1rm != null ? kgText(rs.e1rm) : '–'}</td>
                  <td className="a-f">
                    <button type="button" className="pl-f" onClick={() => w.openFormula(we, workout, i)} title="Izmijeni formulu serije">
                      <span>{rs?.formula ?? '—'}</span><Pencil size={11} aria-hidden />
                    </button>
                  </td>
                  <td className="a-x">
                    <button type="button" className="pl-x" disabled={!canRemove(i)} onClick={() => edit(e => { e.rows.splice(i, 1) })}
                      aria-label={`Ukloni seriju ${i + 1}`} title="Ukloni seriju"><X size={13} /></button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="pl-sets-foot">
        <button type="button" className="te-sets" onClick={() => edit(addRow)}><Plus size={12} /> {flat ? 'Dodaj seriju' : 'Dodaj back-off'}</button>
        <button type="button" className="te-sets" onClick={() => w.openExerciseSettings(we, workout)} title="Metoda, K i zamor za cijelu vježbu">
          <SlidersHorizontal size={12} /> Formula vježbe
        </button>
        {/* iz čega se računa; klik vodi na e1RM i postotak varijacije */}
        {lift && (
          <button type="button" className="pl-link" onClick={w.openSettings} title="Promijeni e1RM ili postotak varijacije za ovaj blok">
            {e1 != null ? `e1RM ${kgText(e1)} kg${pct != null && pct !== 100 ? ` · ${numText(pct)} % od 1RM-a` : ''}` : 'Upiši e1RM bloka'}
          </button>
        )}
        <span className="pl-sets-tip">{flat && e1 == null ? 'Kilaže upisuješ ručno.' : 'Ljubičasto je izračunato.'} Raspon upiši kao 140-150.</span>
      </div>
    </div>
  )
}

// ── opis vježbe ispod naziva ──────────────────────────────────────

export function ExerciseMeta({ we, workout }: { we: WorkoutExercise; workout: Workout }) {
  const w = useWalterCtx()
  const item = itemOfWe(we)
  const meta = metaOf(we)
  const g = volumeGroup(item.group)
  const level = (meta?.level ?? item.level) as 1 | 2 | 3
  const impact = impactOfWe(w.refs, workout, we)
  const method = meta?.method
  return (
    <div className="pl-meta">
      <span>{g !== 'ACC' ? g : groupLabel(item.group)}</span>
      {meta?.priority && <span>{PRIORITIES.find(p => p.id === meta.priority)?.label}</span>}
      {method && (
        <span>{METHOD_LABEL[method]}{method === 'fatigue' ? ` · K ${fmtFactor(meta?.k ?? defaultK(item))}` : method === 'fixed' ? ` · −${numText(meta?.drop ?? 10)} %` : ''}</span>
      )}
      <LevelBadge level={level} onClick={() => w.openInfo(we, workout)} />
      {impact.when && (
        <span className={impact.hit ? 'hit' : ''} title="Mogući utjecaj na idući trening">
          {impact.hit && <ArrowUpRight size={11} aria-hidden />}{impact.when}: {impact.text}
        </span>
      )}
    </div>
  )
}

// ── tjedan ────────────────────────────────────────────────────────

/** Traka raspona: označeni cilj (min–max), ispuna do broja serija i bijela točka na njemu. */
function VolumeBar({ sets, range }: { sets: number; range: Range }) {
  const scale = Math.max(range.max * 1.25, sets, 1)
  const at = (n: number) => Math.min(100, (n / scale) * 100)
  return (
    <span className="pl-vbar" aria-hidden>
      <span className="pl-vbar-r" style={{ left: `${at(range.min)}%`, width: `${at(range.max) - at(range.min)}%` }} />
      <span className="pl-vbar-f" style={{ width: `${at(sets)}%` }} />
      <span className="pl-vbar-d" style={{ left: `${at(sets)}%` }} />
    </span>
  )
}

const statusText = (st: VolumeStatus, sets: number, r: Range): string =>
  st === 'u-rasponu' ? '✓ U rasponu' : st === 'ispod' ? `Nedostaje ${r.min - sets}` : `${sets - r.max} previše`

export function WeekVolume({ week }: { week: Week }) {
  const w = useWalterCtx()
  const vol = weekVolumeOf(week)
  const deload = w.isDeload(week.week_number)
  return (
    <section className="pl-vol" aria-label={deload ? 'Deload · tjedni volumen' : 'Tjedni volumen'}>
      <span className="tp-label pl-vol-h">{deload ? 'Deload · tjedni volumen' : 'Tjedni volumen'}</span>
      {LIFTS.map(l => {
        const v = vol.lifts[l]
        const r = WEEKLY_SETS[l]
        // deload: bez raspona, trake i upozorenja
        const st = deload ? null : statusText(v.status, v.sets, r)
        return (
          <div key={l} className={'pl-vol-c' + (deload ? '' : ' ' + v.status)} title={st ? `Cilj ${r.min}–${r.max} serija · ${st}` : 'Deload: bez raspona'}>
            <span className="pl-vol-top"><small>{l}</small>{v.days > 0 && <i>{v.days}× tjedno</i>}<b>{v.sets}</b></span>
            {st ? (<>
              <VolumeBar sets={v.sets} range={r} />
              <span className="pl-vol-sub"><span>Cilj {r.min}–{r.max}</span><em>{st}</em></span>
            </>) : <span className="pl-vol-sub"><span>Deload · bez raspona</span></span>}
          </div>
        )
      })}
      <button type="button" className="pl-vol-c acc" onClick={() => w.openAcc(week)} title="Pomoćne po mišićnim skupinama">
        <span className="pl-vol-top"><small>Pomoćne</small><b>{vol.acc}</b></span>
        <span className="pl-vol-sub"><span>Po skupinama</span><ChevronRight size={12} aria-hidden /></span>
      </button>
      <div className="pl-vol-c total">
        <span className="pl-vol-top"><small>Ukupno</small><b>{vol.total}</b></span>
        <span className="pl-vol-sub"><span>serija u tjednu</span></span>
      </div>
    </section>
  )
}

export function WeekMenu({ week, acts }: { week: Week; acts: { note: () => void; copy: () => void; remove: () => void } }) {
  const w = useWalterCtx()
  const hasNote = !!week.notes?.trim()
  return (
    <ActionMenu title={`Tjedan ${week.week_number}`} items={[
      { label: hasNote ? 'Uredi komentar tjedna' : 'Dodaj komentar tjedna', icon: <MessageSquare size={14} />, onSelect: acts.note },
      { label: 'Pomoćne po skupinama', icon: <Layers size={14} />, onSelect: () => w.openAcc(week) },
      { label: 'Ispis tjedna', icon: <Printer size={14} />, onSelect: () => w.printWeek(week) },
      'sep',
      { label: 'Kopiraj tjedan', icon: <Copy size={14} />, onSelect: acts.copy },
      { label: 'Kopiraj u drugi blok…', icon: <Copy size={14} />, onSelect: () => w.copyWeekToBlock(week) },
      'sep',
      { label: 'Obriši tjedan', icon: <Trash2 size={14} />, danger: true, onSelect: acts.remove },
    ]}>
      {/* na mobitelu gumb komentara ne stane u red: točka na ••• kaže da komentar postoji */}
      <button type="button" className={'tp-icon' + (hasNote ? ' dot' : '')} title="Komentar, ispis, kopija ili brisanje tjedna" aria-label={`Još za tjedan ${week.week_number}`}><MoreHorizontal size={15} /></button>
    </ActionMenu>
  )
}

// ── skok iz pregleda: sidra u tjednu, danu i vježbi ───────────────

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function FocusAnchor({ kind, id, ctl }: { kind: AnchorKind; id: string; ctl: AnchorCtl }) {
  const { focus } = useWalterCtx()
  const ctlRef = useRef(ctl)
  ctlRef.current = ctl
  const handled = useRef(0)
  useEffect(() => {
    const scrollTo = (onlyIfAbove: boolean) => setTimeout(() => {
      const el = ctlRef.current.el()
      if (!el || (onlyIfAbove && el.getBoundingClientRect().top >= 0)) return
      el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' })
    }, 320) // nakon otvaranja (Collapse traje 280 ms)
    const run = () => {
      const ev = focus.current()
      if (!ev || handled.current === ev.seq) return
      const t = ev.target
      if (kind === 'week' && ev.closeWeek === id) {
        handled.current = ev.seq
        ctlRef.current.close?.()
        if (!t.week) scrollTo(true)
        return
      }
      const hit = kind === 'week' ? t.week === id : kind === 'day' ? t.day === id : t.ex === id
      if (!hit) return
      handled.current = ev.seq
      ctlRef.current.open()
      const deepest = kind === 'ex' || (kind === 'day' && !t.ex) || (kind === 'week' && !t.day && !t.ex)
      if (deepest) scrollTo(false)
    }
    run()
    return focus.subscribe(run)
  }, [focus, kind, id])
  return null
}

// ── otvoreni tjedan: kartice tjedana, volumen, tjedni pregled ─────

type WeekView = 'pregled' | 'dani'

// useLayoutEffect na serveru samo ispisuje upozorenje
const useIsoLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect
const COL_MIN = 340
const COL_GAP = 14

/** Stupci tjednog pregleda: koliko dana stane (najmanje COL_MIN px), u jednako pune retke (4 dana → 2 + 2, ne 3 + 1). */
function useDayCols(n: number, on: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [cols, setCols] = useState(0)
  useIsoLayout(() => {
    const el = ref.current
    if (!on || !el || n === 0) return
    const fit = () => {
      const fits = Math.max(1, Math.floor((el.clientWidth + COL_GAP) / (COL_MIN + COL_GAP)))
      const rows = Math.ceil(n / Math.min(n, fits))
      setCols(Math.ceil(n / rows))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [n, on])
  return [ref, cols] as const
}

export function WeekContent({ week, days }: { week: Week; days: React.ReactNode }) {
  const w = useWalterCtx()
  const key = `pl-week-view-${week.id}`
  const [view, setViewState] = useState<WeekView>(() => {
    try { return sessionStorage.getItem(key) === 'dani' ? 'dani' : 'pregled' } catch { return 'pregled' }
  })
  const setView = useCallback((v: WeekView) => {
    setViewState(v)
    try { sessionStorage.setItem(key, v) } catch { /* privatni način */ }
  }, [key])
  const workouts = sortedDays(week)
  const dayIds = workouts.map(d => d.id).join(',')
  const [colsRef, cols] = useDayCols(workouts.length, view === 'pregled')

  // skok na dan ovog tjedna: prikaži dane
  useEffect(() => {
    const ids = new Set(dayIds.split(','))
    const run = () => { const ev = w.focus.current(); if (ev?.target.day && ids.has(ev.target.day)) setView('dani') }
    run()
    return w.focus.subscribe(run)
  }, [w.focus, dayIds, setView])

  // serije cijelog tjedna jednim upitom
  useEffect(() => {
    if (view !== 'pregled') return
    w.store.ensureMany(sortedDays(week).flatMap(d => (d.workout_exercises ?? []).map(we => ({ we, workout: d }))))
  }, [view, week, w.store])

  const weeks = [...w.weeks].sort((a, b) => a.week_number - b.week_number)
  return (
    <>
      <div className="pl-wk-bar">
        <button type="button" className="pl-wk-back" onClick={() => w.focus.emit({}, week.id)}><ChevronLeft size={13} aria-hidden /> Svi tjedni</button>
        <div className="pl-wk-tabs" role="tablist" aria-label="Tjedni bloka">
          {weeks.map(x => (
            <button key={x.id} type="button" role="tab" aria-selected={x.id === week.id} className="pl-wk-tab"
              onClick={() => { if (x.id !== week.id) w.focus.emit({ week: x.id }, week.id) }}>
              W{x.week_number}{w.isDeload(x.week_number) && <small> · Deload</small>}
            </button>
          ))}
        </div>
        <div className="pl-seg" role="group" aria-label="Prikaz tjedna">
          <button type="button" aria-pressed={view === 'pregled'} onClick={() => setView('pregled')}>Cijeli tjedan</button>
          <button type="button" aria-pressed={view === 'dani'} onClick={() => setView('dani')}>Uredi serije</button>
        </div>
      </div>
      <WeekVolume week={week} />
      {view === 'pregled' ? (
        <div className="pl-cols" ref={colsRef} style={cols ? { '--pl-cols': cols } as React.CSSProperties : undefined}>
          {workouts.map((d, i) => <DayColumn key={d.id} workout={d} index={i} onOpen={exId => w.focus.emit({ day: d.id, ex: exId })} />)}
          {workouts.length === 0 && <p className="pl-col-empty">Tjedan nema dana. Klikni „Dodaj dan treninga”.</p>}
        </div>
      ) : days}
    </>
  )
}

function DayColumn({ workout, index, onOpen }: { workout: Workout; index: number; onOpen: (exId?: string) => void }) {
  const w = useWalterCtx()
  const exs = sortedExercises(workout)
  const sets = exs.reduce((n, we) => n + (we.planned_sets ?? 0), 0)
  return (
    <section className={'pl-col' + (workout.completed ? ' done' : '')} aria-label={`D${index + 1} ${workout.day_name}`}>
      <header className="pl-col-h">
        <button type="button" className="pl-col-t" onClick={() => onOpen()} title="Uredi dan">
          <b>D{index + 1}</b><span>{workout.day_name}</span>
        </button>
        <button type="button" className="pl-col-n" onClick={() => onOpen()} title="Uredi serije dana">{sets} serija <ArrowUpRight size={11} aria-hidden /></button>
        <button type="button" className="tp-icon pl-col-copy" onClick={() => w.copyDayToBlock(workout)} title="Kopiraj dan…" aria-label={`Kopiraj ${workout.day_name}`}><Copy size={13} /></button>
      </header>
      {exs.length > 0 ? (
        <table className="pl-mini">
          <colgroup><col className="m-set" /><col className="m-n" /><col className="m-n" /><col className="m-kg" /><col /></colgroup>
          <thead><tr><th scope="col">Serija</th><th scope="col">Pon.</th><th scope="col">RPE</th><th scope="col">Kg</th><th scope="col">e1RM</th></tr></thead>
          {exs.map(we => <MiniExercise key={we.id} we={we} workout={workout} onOpen={() => onOpen(we.id)} />)}
        </table>
      ) : <p className="pl-col-empty">Nema vježbi. Klikni „Dodaj vježbu”.</p>}
      {!workout.completed && (
        <button type="button" className="pl-col-add" onClick={() => w.openAdd(workout, null)}><Plus size={13} aria-hidden /> Dodaj vježbu</button>
      )}
    </section>
  )
}

function MiniExercise({ we, workout, onOpen }: { we: WorkoutExercise; workout: Workout; onOpen: () => void }) {
  const w = useWalterCtx()
  const snap = useEntry(we, workout, true)
  const ex = snap.ex
  const item = itemOfWe(we)
  const meta = metaOf(we)
  const level = (meta?.level ?? item.level) as 1 | 2 | 3
  const pri = ex?.priority ?? meta?.priority
  const acc = pri ? pri === 'pomocna' : volumeGroup(item.group) === 'ACC'
  const res = ex ? resolveSets(ex.rows, calcOf(ex, w.settings)) : []
  const labels = ex ? rowLabels(ex.rows, ex.method) : []
  const name = we.exercise?.name ?? item.name
  // neodrađena vježba: klik na seriju otvara njenu formulu; odrađena vodi na dan
  const editable = !!ex && !ex.locked && !workout.completed
  return (
    <tbody className={'pl-mini-ex' + (acc ? ' acc' : '')}>
      <tr className="pl-mini-h">
        <th colSpan={5}>
          <div>
            <button type="button" className="pl-mini-name" onClick={onOpen} title={`${name} · uredi serije`}>{name}</button>
            {pri && <span className="pl-mini-pri">{PRIORITIES.find(p => p.id === pri)?.label}</span>}
            <LevelBadge level={level} onClick={() => w.openInfo(we, workout)} />
            {ex?.locked || workout.completed
              ? <Lock size={12} className="pl-mini-lock" aria-label="Započeto" />
              : <button type="button" className="pl-mini-del" onClick={() => w.removeExercise(we, workout)} aria-label={`Ukloni ${name}`} title="Ukloni vježbu"><Trash2 size={12} /></button>}
          </div>
        </th>
      </tr>
      {!ex ? (
        <tr><td colSpan={5} className="pl-mini-wait">{snap.error ? 'Serije se nisu učitale' : 'Učitavanje…'}</td></tr>
      ) : ex.rows.map((r, ri) => {
        const kg = res[ri]?.kg
        const kgMax = res[ri]?.kgMax
        const e1 = res[ri]?.e1rm
        return (
          <tr key={ri} className={'pl-mini-r' + (ex.method !== 'flat' && r.kind === 'top' ? ' top' : '')}
            onClick={() => (editable ? w.openFormula(we, workout, ri) : onOpen())}
            title={editable ? `${labels[ri]} · klikni za formulu serije` : 'Odrađeno · otvori dan'}>
            <td>{labels[ri]}</td>
            <td className={r.reps == null ? 'nil' : ''}>{r.reps ?? '–'}</td>
            <td className={r.rpe == null ? 'nil' : ''}>{r.rpe != null ? numText(r.rpe) : '–'}</td>
            <td className={kg == null ? 'nil' : res[ri]?.auto ? 'auto' : 'kg'}>{kgMax != null ? kgRangeText(kg, kgMax) : kgText(kg)}</td>
            <td className={e1 == null ? 'nil' : 'e1'}>{e1 != null ? kgText(e1) : '–'}</td>
          </tr>
        )
      })}
    </tbody>
  )
}

// ── dan: prijedlozi pomoćnih ──────────────────────────────────────

export function DaySuggestions({ workout }: { workout: Workout }) {
  const w = useWalterCtx()
  const [more, setMore] = useState(false)
  if (workout.completed) return null
  const sg = suggestionsForDay(w.refs, w.weeks, workout)
  const card = (x: (typeof sg.picks)[number]) => (
    <button key={x.group} type="button" className="pl-sug" onClick={() => w.openAdd(workout, x.item)}>
      <span className="tp-label">{groupLabel(x.group)}</span>
      <span className="pl-sug-n"><Plus size={12} aria-hidden /> {x.item.name}</span>
      <span className="pl-sug-m"><LevelBadge level={x.item.level} /> {x.item.muscles}</span>
      {x.overlap.length > 0 && sg.next && <span className="pl-overlap"><ArrowUpRight size={12} aria-hidden />{x.overlap.join(' · ')} · {sg.next.when.toLowerCase()}</span>}
    </button>
  )
  if (sg.picks.length === 0) return null
  return (
    <div className="pl-sugs">
      <div className="pl-sugs-h">
        <span className="tp-label">ACC prijedlozi</span>
        <button type="button" className="pl-link" onClick={w.openFatigue}>Kako čitati levele?</button>
        <span className="pl-sugs-next" title="Prvi SBD trening u iduća 3 dana">{sg.next ? `${sg.next.when} — ${sg.next.lifts.join(' · ')}` : 'Bez SBD treninga u iduća 3 dana'}</span>
      </div>
      <div className="pl-sugs-row">{sg.picks.map(card)}</div>
      {sg.rest.length > 0 && (
        <>
          <button type="button" className="pl-more" aria-expanded={more} onClick={() => setMore(m => !m)}>
            <ChevronRight size={12} className={more ? 'rot' : ''} aria-hidden /> Ostale skupine ({sg.rest.length})
          </button>
          <Collapse open={more}><div className="pl-sugs-row">{sg.rest.map(card)}</div></Collapse>
        </>
      )}
    </div>
  )
}

// ── ispis tjedna ──────────────────────────────────────────────────

export function PrintWeek({ block, week, athleteName }: { block: PBlock; week: PBlock['weeks'][number]; athleteName: string }) {
  const deload = block.settings.deload.includes(week.number)
  return (
    <div className="pl-print" aria-hidden>
      <h1>{athleteName} · {block.name}</h1>
      <h2>W{week.number}{deload ? ' · Deload' : ''}</h2>
      {week.notes && <p className="note">{week.notes}</p>}
      {week.days.map((d, di) => (
        <div key={d.workoutId} className="day">
          <h3>D{di + 1} · {d.dayName} <small>{d.date.split('-').reverse().join('.')}.</small></h3>
          <table>
            <thead><tr><th>Vježba</th><th>Serija</th><th>Pon.</th><th>RPE</th><th>Kg</th></tr></thead>
            <tbody>
              {d.exercises.flatMap(ex => {
                const res = resolveSets(ex.rows, calcOf(ex, block.settings))
                const labels = rowLabels(ex.rows, ex.method)
                return ex.rows.map((r, i) => (
                  <tr key={`${ex.uid}-${i}`} className={i === 0 ? 'first' : ''}>
                    <td>{i === 0 ? ex.item.name : ''}</td>
                    <td>{labels[i]}</td>
                    <td>{r.reps ?? ''}</td>
                    <td>{r.rpe != null ? numText(r.rpe) : ''}</td>
                    <td>{res[i]?.kgMax != null ? kgRangeText(res[i].kg, res[i].kgMax) : kgText(res[i]?.kg)}</td>
                  </tr>
                ))
              })}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}
