'use client'
// Walterovi dodaci u klasičnom editoru: serije s formulama, opis vježbe,
// tjedni volumen, prijedlozi pomoćnih, izbornik tjedna i ispis.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ArrowUpRight, ChevronRight, Copy, Layers, Loader2, MoreHorizontal, Pencil, Plus, Printer, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { Collapse } from '@/components/ui/collapse'
import {
  WEEKLY_SETS, resolveSets, rowLabels, isManual, canMakeBackoff, fmtFactor,
  type Lift, type SetRow,
} from '@/lib/block-programming'
import type { Week, Workout, WorkoutExercise } from '../../training/types'
import { groupLabel, volumeGroup } from './catalog'
import { itemOfWe, metaOf, impactOfWe, suggestionsForDay, weekVolumeOf } from './classic'
import { METHOD_LABEL, calcOf, defaultK, exerciseE1rm, type PBlock, type PExercise } from './model'
import { addRow, type EntrySnap } from './plan-store'
import { LevelBadge, kgText, numText, parseNum } from './ui'
import { useWalterCtx } from './walter-ctx'

const LIFTS: Lift[] = ['SQ', 'BP', 'DL']

function useEntry(we: WorkoutExercise, workout: Workout): EntrySnap {
  const { store } = useWalterCtx()
  const subscribe = useCallback((fn: () => void) => store.subscribe(we.id, fn), [store, we.id])
  const get = useCallback(() => store.snapshot(we.id), [store, we.id])
  const snap = useSyncExternalStore(subscribe, get, get)
  useEffect(() => {
    store.touch(we, workout)
    if (!snap.ex && !snap.loading && !snap.error) store.ensure(we, workout)
  }, [store, snap, we, workout])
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
  const lift = volumeGroup(ex.item.group) !== 'ACC'
  const edit = (fn: (e: PExercise) => void) => { w.store.edit(we, workout, fn) }
  const setRow = (i: number, patch: Partial<SetRow>) => edit(e => { e.rows[i] = { ...e.rows[i], ...patch } })
  const commitKg = (i: number, text: string) => {
    const v = parseNum(text)
    if (v == null) setRow(i, { kg: null, manual: flat })
    else if (v !== res[i]?.kg || !res[i]?.auto) setRow(i, { kg: v, manual: true })
  }
  const canRemove = (i: number) => ex.rows.length > 1 && (flat || ex.rows[i].kind !== 'top' || ex.rows.filter(r => r.kind === 'top').length > 1)

  return (
    <div className="tp-sets pl-sets">
      <div className="pl-sets-bar">
        <span><span className="tp-label">Metoda</span><b>{METHOD_LABEL[ex.method]}</b></span>
        {ex.method === 'fatigue' && <span><span className="tp-label">K</span><b>{fmtFactor(ex.k)}</b></span>}
        {ex.method === 'fixed' && <span><span className="tp-label">Pad</span><b>{numText(ex.drop)} %</b></span>}
        {lift && <span><span className="tp-label">e1RM</span><b>{e1 != null ? `${kgText(e1)} kg` : '—'}</b></span>}
        <button type="button" className="te-sets" onClick={() => w.openExerciseSettings(we, workout)}><SlidersHorizontal size={12} /> Metoda i K</button>
      </div>

      <div className="set-log-header pl-grid">
        <div><span className="slh-lbl">SET</span></div>
        <div><span className="slh-lbl">KG</span></div>
        <div><span className="slh-lbl">REPS</span></div>
        <div><span className="slh-lbl">RPE</span></div>
        <div><span className="slh-lbl">E1RM</span></div>
        <div><span className="slh-lbl">{flat ? '' : 'TOP'}</span></div>
      </div>

      {ex.rows.map((r, i) => {
        const rs = res[i]
        const isTop = r.kind === 'top'
        // ravne serije su ručni unos: ↺ tamo samo makne vlastitu formulu
        const custom = flat ? !!r.f : (isManual(r) || !!r.f)
        const showFormula = !flat || !!r.f
        return (
          <div key={i} className="tp-set">
            {!flat && <div aria-hidden className={'pl-role ' + (isTop ? 'top' : 'bo')} />}
            <div className="set-log-row pl-grid">
              <div className="pl-set-n">
                <span>S{i + 1}</span>
                {!flat && <em className={isTop ? 'top' : ''}>{labels[i]}</em>}
              </div>
              <div>
                <PlanInput value={rs?.kg != null ? numText(rs.kg) : ''} placeholder="kg" label={`Kilaža serije ${i + 1}`}
                  className={rs?.auto ? 'auto' : ''} onCommit={v => commitKg(i, v)} />
              </div>
              <div>
                <PlanInput value={r.reps != null ? String(r.reps) : ''} placeholder="pon." mode="numeric" label={`Ponavljanja serije ${i + 1}`}
                  onCommit={v => { const n = parseNum(v); setRow(i, { reps: n != null && n >= 1 ? Math.round(n) : null }) }} />
              </div>
              <div>
                <PlanInput value={numText(r.rpe)} placeholder="—" label={`RPE serije ${i + 1}`}
                  onCommit={v => { const n = parseNum(v); setRow(i, { rpe: n != null && n >= 1 && n <= 10 ? Math.round(n * 2) / 2 : null }) }} />
              </div>
              <div className="pl-e1">{rs?.e1rm != null ? kgText(rs.e1rm) : '–'}</div>
              <div>
                {flat ? (
                  <button type="button" className="pl-x" disabled={!canRemove(i)} onClick={() => edit(e => { e.rows.splice(i, 1) })}
                    aria-label={`Ukloni seriju ${i + 1}`} title="Ukloni seriju"><X size={13} /></button>
                ) : (
                  <button type="button" className={'pl-star' + (isTop ? ' on' : '')} aria-pressed={isTop}
                    disabled={isTop && !canMakeBackoff(ex.rows, i)}
                    title={isTop ? 'Top set · klikni za back-off' : 'Back-off · klikni za top set'}
                    onClick={() => setRow(i, isTop ? { kind: 'backoff', rpe: null } : { kind: 'top', rpe: r.rpe ?? 8 })}>{isTop ? '★' : '☆'}</button>
                )}
              </div>
            </div>
            {showFormula && (
              <div className="pl-f-row">
                <span className="tp-label">Formula</span>
                <button type="button" className="pl-f" onClick={() => w.openFormula(we, workout, i)} title="Izmijeni formulu serije">
                  <span>{rs?.formula ?? '—'}</span>{rs?.kg != null && rs.auto && <b>{kgText(rs.kg)} kg</b>}<Pencil size={11} aria-hidden />
                </button>
                {custom && (
                  <button type="button" className="pl-x" title="Vrati izračun (makni ručnu kilažu i formulu)" aria-label="Vrati izračun"
                    onClick={() => setRow(i, flat ? { f: null, manual: true } : { kg: null, manual: false, f: null })}><RotateCcw size={12} /></button>
                )}
                {!flat && (
                  <button type="button" className="pl-x" disabled={!canRemove(i)} onClick={() => edit(e => { e.rows.splice(i, 1) })}
                    aria-label={`Ukloni seriju ${i + 1}`} title="Ukloni seriju"><X size={13} /></button>
                )}
              </div>
            )}
          </div>
        )
      })}

      <div className="pl-sets-foot">
        <button type="button" className="te-sets" onClick={() => edit(addRow)}><Plus size={12} /> {flat ? 'Dodaj seriju' : 'Dodaj back-off'}</button>
        <span>{flat ? 'Ravne serije · kilaže upisuješ ručno · sprema se automatski' : 'T = top set · BO = back-off · ljubičasto = izračunato · sprema se automatski'}</span>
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
      {method && (
        <span>{METHOD_LABEL[method]}{method === 'fatigue' ? ` · K ${fmtFactor(meta?.k ?? defaultK(item))}` : method === 'fixed' ? ` · −${numText(meta?.drop ?? 10)} %` : ''}</span>
      )}
      <LevelBadge level={level} onClick={w.openFatigue} />
      {impact.when && (
        <span className={impact.hit ? 'hit' : ''} title="Mogući utjecaj na idući trening">
          {impact.hit && <ArrowUpRight size={11} aria-hidden />}{impact.when}: {impact.text}
        </span>
      )}
    </div>
  )
}

export function ExerciseTools({ we, workout }: { we: WorkoutExercise; workout: Workout }) {
  const w = useWalterCtx()
  return (
    <button type="button" className="tp-icon" onClick={() => w.openExerciseSettings(we, workout)} title="Metoda, K i zamor" aria-label="Metoda, K i zamor">
      <MoreHorizontal size={15} />
    </button>
  )
}

// ── tjedan ────────────────────────────────────────────────────────

export function WeekVolume({ week }: { week: Week }) {
  const w = useWalterCtx()
  const vol = weekVolumeOf(week)
  const deload = w.isDeload(week.week_number)
  return (
    <div className="pl-vol">
      <span className="tp-label">{deload ? 'Deload · radne serije' : 'Radne serije tjedno'}</span>
      {LIFTS.map(l => {
        const v = vol.lifts[l]
        const r = WEEKLY_SETS[l]
        const st = deload ? '' : v.status
        return (
          <span key={l} className={'pl-vol-l ' + st} title={deload ? 'Deload: bez raspona' : `Cilj ${r.min}–${r.max} serija, ${v.days}× tjedno`}>
            <small>{l}</small><b>{v.sets}</b>{!deload && <em>/ {r.min}–{r.max}</em>}
          </span>
        )
      })}
      <button type="button" className="pl-vol-l acc" onClick={() => w.openAcc(week)} title="Pomoćne po mišićnim skupinama">
        <small>ACC</small><b>{vol.acc}</b><ChevronRight size={12} aria-hidden />
      </button>
      <span className="pl-vol-l total"><small>Ukupno</small><b>{vol.total}</b></span>
    </div>
  )
}

export function WeekMenu({ week }: { week: Week }) {
  const w = useWalterCtx()
  return (
    <span className="pl-menu-wrap" onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
      {/* bez portala: klikovi moraju stati ovdje, inače otvaraju/zatvaraju tjedan */}
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <button type="button" className="tp-icon" title="Još za tjedan" aria-label={`Još za tjedan ${week.week_number}`}><MoreHorizontal size={15} /></button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Content className="ui-menu" side="bottom" align="end" sideOffset={6} collisionPadding={12} style={{ minWidth: 220, padding: '6px 0' }}>
          <DropdownMenu.Item className="ui-item" onSelect={() => w.printWeek(week)}><Printer size={14} /> Ispis tjedna</DropdownMenu.Item>
          <DropdownMenu.Item className="ui-item" onSelect={() => w.copyWeekToBlock(week)}><Copy size={14} /> Kopiraj u drugi blok…</DropdownMenu.Item>
          <DropdownMenu.Item className="ui-item" onSelect={() => w.openAcc(week)}><Layers size={14} /> Pomoćne po skupinama</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Root>
    </span>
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
        <span className="tp-label">Prijedlog pomoćnih</span>
        <span className="pl-sugs-next">{sg.next ? `${sg.next.when}: ${sg.next.lifts.join(' · ')}` : 'Bez SBD treninga u iduća 3 dana'}</span>
        <button type="button" className="pl-link" onClick={w.openFatigue}>Kako čitati levele?</button>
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
                    <td>{kgText(res[i]?.kg)}</td>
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
