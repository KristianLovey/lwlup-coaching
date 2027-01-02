'use client'
// Prozori Walterovog planera.
import { useMemo, useState } from 'react'
import * as Slider from '@radix-ui/react-slider'
import { Check, ChevronLeft, ChevronRight, ExternalLink, Plus, ArrowUpRight, RotateCcw } from 'lucide-react'
import { Collapse } from '@/components/ui/collapse'
import {
  resolveSets, rowLabels, isManual, hasRange, kgRangeText, plate, fmtFactor, fmtNum, rpePct, BACKOFF_STEP, K_RANGE, RPE_MIN, RPE_MAX, RPE_TABLE, TABLE_MAX_REPS,
  type SetRow, type Formula, type ExerciseMethod, type Lift,
} from '@/lib/block-programming'
import {
  CATALOG, GROUPS, ACC_GROUPS, LIFT_GROUPS, LIFT_NAME, PCT_MIN, PCT_MAX, itemsOf, catalogItem, dbName, groupLabel, findDbExercise, volumeGroup, describeExercise,
  type CatalogItem, type GroupId, type Level, type DbExercise,
} from './catalog'
import {
  PRIORITIES, METHOD_LONG, METHOD_LABEL, LEVEL_LABEL, calcOf, resolveExercise, exerciseFromForm, defaultK, daySets, dayLocked, isDeload, hasLiftPct, itemPct,
  type PExercise, type PBlock, type Settings, type Priority, type BlockListItem, type NewExerciseForm,
} from './model'
import { CHAPTERS } from './prirucnik'
import { PlDialog, LevelBadge, Field, parseNum, kgText, numText } from './ui'

const isLiftGroup = (g: GroupId) => g === 'SQ' || g === 'BP' || g === 'DL'

// ── Novi blok ─────────────────────────────────────────────────────

export function NewBlockDialog({ busy, onConfirm, onClose }: { busy: boolean; onConfirm: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState('')
  return (
    <PlDialog open onClose={onClose} title="Novi blok">
      <form className="pl-modal-b" onSubmit={e => { e.preventDefault(); if (name.trim() && !busy) onConfirm(name.trim()) }}>
        <Field label="Naziv">
          <input className="pl-input" value={name} onChange={e => setName(e.target.value)} placeholder="npr. Blok 7 · Snaga" autoFocus maxLength={120} />
        </Field>
        <p className="pl-note">Počinje danas i prazan je. Trenutni blok ostaje isti dok novi ne označiš kvačicom u popisu „Blokovi”.</p>
        <button type="submit" className="tp-btn tp-btn--fill pl-wide" disabled={busy || !name.trim()}>{busy ? 'Stvaram…' : 'Napravi blok'}</button>
      </form>
    </PlDialog>
  )
}

// ── Kopiraj blok ──────────────────────────────────────────────────

export function CopyBlockDialog({ defaultName, weeks, busy, onConfirm, onClose }: {
  defaultName: string; weeks: number; busy: boolean; onConfirm: (name: string) => void; onClose: () => void
}) {
  const [name, setName] = useState(defaultName)
  return (
    <PlDialog open onClose={onClose} title="Kopiraj blok">
      <Field label="Naziv novog bloka">
        <input className="pl-input" value={name} onChange={e => setName(e.target.value)} autoFocus maxLength={120} />
      </Field>
      <p className="pl-note">Kopiraju se svi tjedni ({weeks}), uključujući bilješke, postavke i e1RM. Izvornik ostaje zaseban.</p>
      <button type="button" className="tp-btn tp-btn--fill pl-wide" disabled={busy || !name.trim()} onClick={() => onConfirm(name.trim())}>
        {busy ? 'Kopiram…' : 'Spremi i otvori kopiju'}
      </button>
    </PlDialog>
  )
}

// ── Postavke bloka ────────────────────────────────────────────────

/** Postotak iz polja: prazno = iz kataloga (null), izvan raspona = undefined. */
const readPct = (text: string): number | null | undefined => {
  if (!text.trim()) return null
  const n = parseNum(text)
  return n != null && n >= PCT_MIN && n <= PCT_MAX ? Math.round(n * 10) / 10 : undefined
}

export function BlockSettingsDialog({ athleteName, settings, weekNumbers, variations, plannerColumn, onApply, onClose }: {
  athleteName: string
  settings: Settings
  weekNumbers: number[]
  /** varijacije SBD-a koje su u bloku (i one kojima je postotak već promijenjen) */
  variations: CatalogItem[]
  plannerColumn: boolean
  onApply: (s: Settings) => void | Promise<void>
  onClose: () => void
}) {
  const [e1, setE1] = useState<Record<Lift, string>>({
    SQ: numText(settings.e1rm.SQ), BP: numText(settings.e1rm.BP), DL: numText(settings.e1rm.DL),
  })
  const [deload, setDeload] = useState<number[]>(settings.deload)
  const [keys, setKeys] = useState<string[]>(() => variations.map(v => v.key))
  const [pct, setPct] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(settings.pct).map(([k, v]) => [k, numText(v)])))
  const [busy, setBusy] = useState(false)
  const items = keys.map(k => catalogItem(k)).filter((i): i is CatalogItem => !!i)
  const badPct = items.some(i => readPct(pct[i.key] ?? '') === undefined)
  const apply = async () => {
    const own: Record<string, number> = {}
    for (const i of items) {
      const v = readPct(pct[i.key] ?? '')
      if (v != null && v !== i.pct) own[i.key] = v // jednako katalogu: ne sprema se, pa prati katalog
    }
    setBusy(true)
    try {
      await onApply({ e1rm: { SQ: parseNum(e1.SQ), BP: parseNum(e1.BP), DL: parseNum(e1.DL) }, deload: [...deload].sort((a, b) => a - b), pct: own })
    } finally { setBusy(false) }
  }
  return (
    <PlDialog open onClose={onClose} title="Postavke bloka" eyebrow={athleteName}>
      <div className="pl-grid3 pl-e1rm">
        {(['SQ', 'BP', 'DL'] as const).map(l => (
          <Field key={l} label={`${l} · e1RM (kg)`}>
            <input className="pl-input" inputMode="decimal" value={e1[l]} onChange={e => setE1(v => ({ ...v, [l]: e.target.value }))} />
          </Field>
        ))}
      </div>

      <div className="tp-label pl-gap">Postotci varijacija · samo ovaj blok</div>
      {items.length > 0 ? (
        <ul className="pl-pct">
          {items.map(i => {
            const text = pct[i.key] ?? ''
            const v = readPct(text)
            const lift = volumeGroup(i.group) as Lift
            const base = parseNum(e1[lift])
            return (
              <li key={i.key}>
                <span className="pl-pct-n">{dbName(i)}<small>{i.name !== dbName(i) ? `${i.name} · ` : ''}{base && v !== undefined ? `e1RM\u00a0${kgText(Math.round(base * (v ?? i.pct ?? 100) / 10) / 10)}\u00a0kg` : LIFT_NAME[lift]}</small></span>
                <span className={'pl-pct-in' + (v === undefined ? ' bad' : v != null && v !== i.pct ? ' own' : '')}>
                  <input inputMode="decimal" value={text} placeholder={numText(i.pct)} aria-label={`${dbName(i)}: postotak 1RM-a`} aria-invalid={v === undefined}
                    onChange={e => setPct(p => ({ ...p, [i.key]: e.target.value }))} />
                  <i aria-hidden>%</i>
                </span>
                <button type="button" className="pl-x" disabled={!text} onClick={() => setPct(p => ({ ...p, [i.key]: '' }))}
                  title={`Vrati na ${numText(i.pct)} %`} aria-label={`${dbName(i)}: vrati na ${numText(i.pct)} %`}><RotateCcw size={13} /></button>
              </li>
            )
          })}
        </ul>
      ) : <span className="pl-muted">U bloku još nema varijacija.</span>}
      <select className="pl-input pl-pct-add" value="" aria-label="Dodaj varijaciju" onChange={e => { const k = e.target.value; if (k) setKeys(ks => [...ks, k]) }}>
        <option value="">+ Dodaj varijaciju…</option>
        {LIFT_GROUPS.map(l => (
          <optgroup key={l} label={LIFT_NAME[l]}>
            {itemsOf(l).filter(i => i.pct != null && i.pct !== 100 && !keys.includes(i.key)).map(i => <option key={i.key} value={i.key}>{dbName(i)} · {numText(i.pct)} %</option>)}
          </optgroup>
        ))}
      </select>
      {badPct && <p className="pl-note warn">Postotak mora biti između {PCT_MIN} i {PCT_MAX}.</p>}

      <div className="tp-label pl-gap">Deload tjedni</div>
      <div className="pl-chips">
        {weekNumbers.length === 0 && <span className="pl-muted">Blok još nema tjedana.</span>}
        {weekNumbers.map(n => {
          const on = deload.includes(n)
          return (
            <button key={n} type="button" className={'tp-chip' + (on ? ' on' : '')} aria-pressed={on}
              onClick={() => setDeload(d => (on ? d.filter(x => x !== n) : [...d, n]))}>W{n}</button>
          )
        })}
      </div>
      <p className="pl-note">e1RM i postotci odmah mijenjaju izračunate kilaže u svim tjednima. Ručno upisane kilaže i započeti treninzi ostaju isti. Deload je samo oznaka tjedna.</p>
      {!plannerColumn && (
        <p className="pl-note warn">e1RM i deload se još ne spremaju u bazu (čeka se migracija <code>blocks.planner</code>). Vrijede do osvježavanja stranice.</p>
      )}
      <button type="button" className="tp-btn tp-btn--fill pl-wide" disabled={busy || badPct} onClick={apply}>{busy ? 'Spremam…' : 'Primijeni i spremi'}</button>
    </PlDialog>
  )
}

// ── Postavke vježbe ───────────────────────────────────────────────

export function ExerciseSettingsDialog({ ex, settings, dbExercises, onApply, onRemove, onClose }: {
  ex: PExercise; settings: Settings; dbExercises: DbExercise[]
  onApply: (next: PExercise) => void; onRemove: () => void; onClose: () => void
}) {
  const options = useMemo(() => {
    const list = itemsOf(ex.item.group)
    return list.some(i => i.key === ex.item.key) ? list : [ex.item, ...list]
  }, [ex.item])
  const [key, setKey] = useState(ex.item.key)
  const [method, setMethod] = useState<ExerciseMethod>(ex.method)
  const [k, setK] = useState(numText(ex.k))
  const [drop, setDrop] = useState(numText(ex.drop))
  const [level, setLevel] = useState<string>(ex.levelManual ? String(ex.level) : 'auto')
  const item = options.find(i => i.key === key) ?? ex.item
  const lift = volumeGroup(item.group)
  const range = lift !== 'ACC' ? K_RANGE[lift] : null

  const apply = () => {
    let rows = ex.rows
    if (method !== ex.method) {
      const resolved = resolveExercise(ex, settings)
      if (method === 'flat') {
        const auto = hasLiftPct({ ...ex, item })
        rows = ex.rows.map((r, i) => {
          const keep = isManual(r) || !auto || rpePct(r.reps, r.rpe) == null
          const kg = keep ? resolved[i]?.kg ?? null : null
          return { kind: 'top' as const, reps: r.reps, rpe: r.rpe, kg, manual: kg != null, f: null }
        })
      } else if (ex.method === 'flat') {
        rows = ex.rows.map((r, i) => (i === 0
          ? { kind: 'top' as const, reps: r.reps, rpe: r.rpe ?? 8, kg: null, manual: false, f: null }
          : { kind: 'backoff' as const, reps: r.reps, rpe: null, kg: null, manual: false, f: null }))
      }
    }
    const lv = level === 'auto' ? null : (Number(level) as Level)
    onApply({
      ...ex,
      item,
      exerciseId: item.key === ex.item.key ? ex.exerciseId : findDbExercise(item, dbExercises)?.id ?? null,
      method,
      k: parseNum(k) ?? ex.k,
      drop: parseNum(drop) ?? ex.drop,
      level: lv ?? item.level,
      levelManual: lv != null,
      rows,
    })
  }

  return (
    <PlDialog open onClose={onClose} title="Postavke vježbe" eyebrow={groupLabel(ex.item.group)}>
      <Field label="Vježba">
        <select className="pl-input" value={key} onChange={e => setKey(e.target.value)}>
          {options.map(i => <option key={i.key} value={i.key}>{i.name}</option>)}
        </select>
      </Field>
      <div className="pl-grid2">
        <Field label="Metoda">
          <select className="pl-input" value={method} onChange={e => setMethod(e.target.value as ExerciseMethod)}>
            {(['fatigue', 'fixed', 'flat'] as const).map(m => <option key={m} value={m}>{METHOD_LONG[m]}</option>)}
          </select>
        </Field>
        {method === 'fatigue' && (
          <Field label="Koeficijent K" hint={range ? `Raspon ${fmtFactor(range.min)}–${fmtFactor(range.max)}` : undefined}>
            <input className="pl-input" inputMode="decimal" value={k} onChange={e => setK(e.target.value)} />
          </Field>
        )}
        {method === 'fixed' && (
          <Field label="Pad (%)"><input className="pl-input" inputMode="decimal" value={drop} onChange={e => setDrop(e.target.value)} /></Field>
        )}
        <Field label="Zamor">
          <select className="pl-input" value={level} onChange={e => setLevel(e.target.value)}>
            <option value="auto">Automatski · L{item.level}</option>
            {([1, 2, 3] as const).map(l => <option key={l} value={l}>L{l} · {LEVEL_LABEL[l]}</option>)}
          </select>
        </Field>
      </div>
      <p className="pl-note">Metoda, K i zamor vrijede za cijelu vježbu. Promjena metode računa serije iznova; ručno upisane kilaže ostaju. Sprema se odmah.</p>
      <div className="pl-actions">
        <button type="button" className="tp-btn pl-danger" onClick={onRemove}>Ukloni vježbu</button>
        <button type="button" className="tp-btn tp-btn--fill" onClick={apply}>Primijeni</button>
      </div>
    </PlDialog>
  )
}

// ── Formula serije ────────────────────────────────────────────────

type FMode = 'inherit' | 'fatigue' | 'fixed' | 'prev' | 'pct' | 'rpe' | 'manual' | 'range'
const F_LABEL: Record<FMode, string> = {
  inherit: 'Preuzmi metodu vježbe',
  fatigue: 'Prema zamoru',
  fixed: 'Fiksni pad od top seta',
  prev: 'Pad od prethodne serije',
  pct: 'Postotak e1RM-a',
  rpe: 'RPE tablica',
  manual: 'Ručna kilaža',
  range: 'Raspon kilaže',
}

/** Granice i korak slidera raspona: oko e1RM-a vježbe, inače oko trenutne kilaže. */
function rangeScale(e1: number | null, around: number | null, lift: boolean) {
  const step = lift ? 2.5 : 1
  const snap = (n: number) => (lift ? plate(n) : Math.round(n))
  let min = e1 ? snap(e1 * 0.5) : around ? snap(around * 0.6) : 20
  let max = e1 ? snap(e1 * 1.05) : around ? snap(around * 1.3) : 200
  if (around != null) { min = Math.min(min, snap(around * 0.9)); max = Math.max(max, snap(around * 1.1)) }
  return { min: Math.max(step, min), max: Math.max(min + step * 4, max), step }
}

export function FormulaDialog({ ex, index, settings, onApply, onClose }: {
  ex: PExercise; index: number; settings: Settings; onApply: (row: SetRow) => void; onClose: () => void
}) {
  const row = ex.rows[index]
  const labels = rowLabels(ex.rows, ex.method)
  const resolvedNow = resolveExercise(ex, settings)
  const f = row.f as (Formula & Record<string, any>) | null
  const [mode, setMode] = useState<FMode>(hasRange(row) ? 'range' : isManual(row) ? 'manual' : f ? f.kind : 'inherit')
  const [k, setK] = useState(numText(f?.k ?? ex.k))
  const [step, setStep] = useState(numText(f?.step ?? BACKOFF_STEP))
  const [from, setFrom] = useState<string>(f?.from != null ? String(f.from) : '')
  const [drop, setDrop] = useState(numText(f?.drop ?? ex.drop))
  const [pct, setPct] = useState(numText(f?.pct ?? 80))
  const [rpe, setRpe] = useState(numText(row.rpe))
  const [kg, setKg] = useState(numText(row.kg ?? resolvedNow[index]?.kg ?? null))
  // raspon: zadano ±3 % oko trenutne kilaže serije
  const e1 = calcOf(ex, settings).e1rm
  const liftEx = hasLiftPct(ex)
  const nowKg = resolvedNow[index]?.kg ?? null
  const scale = rangeScale(e1, row.kgMax ?? nowKg, liftEx)
  const [range, setRange] = useState<[number, number]>(() => {
    if (hasRange(row)) return [row.kg!, row.kgMax!]
    const c = nowKg ?? (e1 ? e1 * 0.8 : (scale.min + scale.max) / 2)
    const snap = (n: number) => (liftEx ? plate(n) : Math.round(n))
    const lo = snap(c * 0.97)
    const hi = Math.max(snap(c * 1.03), lo + scale.step * 2)
    return [lo, hi]
  })
  const [rangeTxt, setRangeTxt] = useState<[string | null, string | null]>([null, null])
  const sMin = Math.min(scale.min, range[0])
  const sMax = Math.max(scale.max, range[1])
  const pctOf = (n: number) => (e1 ? `${fmtNum(n / e1 * 100, 0)} % e1RM-a` : null)
  const typeRange = (side: 0 | 1, v: string) => {
    setRangeTxt(t => (side === 0 ? [v, t[1]] : [t[0], v]))
    const n = parseNum(v)
    if (n != null && n > 0) setRange(r => (side === 0 ? [n, r[1]] : [r[0], n]))
  }

  const tops = ex.rows.flatMap((r, i) => (r.kind === 'top' ? [i] : []))
  const autoTop = (() => {
    const before = tops.filter(t => t < index)
    const t = before.length ? before[before.length - 1] : tops[0]
    return t != null && t !== index ? labels[t] : null
  })()
  // „T1 · Top set 1 · 160 kg × 5”: dva slična top seta razlikuju se po kilaži i ponavljanjima
  const topLabel = (t: number) => {
    const kg = resolvedNow[t]?.kg
    const reps = ex.rows[t].reps
    return `${labels[t]} · Top set ${tops.indexOf(t) + 1}${kg != null ? ` · ${kgText(kg)} kg` : ''}${reps != null ? ` × ${reps}` : ''}`
  }

  const build = (): SetRow => {
    const base = { ...row, manual: false, kg: null, kgMax: null }
    const fromN = from === '' ? null : Number(from)
    switch (mode) {
      case 'inherit': return { ...base, f: null }
      case 'fatigue': return { ...base, f: { kind: 'fatigue', k: parseNum(k), step: parseNum(step), from: fromN } }
      case 'fixed': return { ...base, f: { kind: 'fixed', drop: parseNum(drop), from: fromN } }
      case 'prev': return { ...base, f: { kind: 'prev', drop: parseNum(drop) } }
      case 'pct': return { ...base, f: { kind: 'pct', pct: parseNum(pct) ?? 80 } }
      case 'rpe': return { ...base, rpe: parseNum(rpe), f: { kind: 'rpe' } }
      case 'manual': return { ...row, manual: true, kg: parseNum(kg), kgMax: null, f: null }
      case 'range': {
        const lo = Math.min(range[0], range[1])
        const hi = Math.max(range[0], range[1])
        return { ...row, manual: true, kg: lo, kgMax: hi > lo ? hi : null, f: null }
      }
    }
  }
  const next = build()
  const preview = resolveSets(ex.rows.map((r, i) => (i === index ? next : r)), calcOf(ex, settings))[index]
  const rpeOk = mode !== 'rpe' || (next.rpe != null && next.rpe >= RPE_MIN && next.rpe <= RPE_MAX)

  return (
    <PlDialog open onClose={onClose} title={`Formula · ${labels[index]}`} eyebrow={ex.item.name}>
      <Field label="Izračun">
        <select className="pl-input" value={mode} onChange={e => setMode(e.target.value as FMode)}>
          {(Object.keys(F_LABEL) as FMode[]).map(m => <option key={m} value={m}>{F_LABEL[m]}</option>)}
        </select>
      </Field>
      {(mode === 'fatigue' || mode === 'fixed') && (
        <Field label="Računaj od">
          <select className="pl-input" value={from} onChange={e => setFrom(e.target.value)}>
            <option value="">Automatski · {autoTop ?? 'nema top seta'}</option>
            {tops.filter(t => t !== index).map(t => <option key={t} value={tops.indexOf(t)}>{topLabel(t)}</option>)}
          </select>
        </Field>
      )}
      {mode === 'prev' && (
        <Field label="Računaj od">
          <input className="pl-input" readOnly value={index > 0 ? `Automatski · prethodna serija (${labels[index - 1]})` : 'Nema prethodne serije'} />
        </Field>
      )}
      <div className="pl-grid2">
        {mode === 'fatigue' && <>
          <Field label="Koeficijent K"><input className="pl-input" inputMode="decimal" value={k} onChange={e => setK(e.target.value)} /></Field>
          <Field label="Faktor po koraku"><input className="pl-input" inputMode="decimal" value={step} onChange={e => setStep(e.target.value)} /></Field>
        </>}
        {(mode === 'fixed' || mode === 'prev') && (
          <Field label="Pad (%)"><input className="pl-input" inputMode="decimal" value={drop} onChange={e => setDrop(e.target.value)} /></Field>
        )}
        {mode === 'pct' && <Field label="% e1RM-a"><input className="pl-input" inputMode="decimal" value={pct} onChange={e => setPct(e.target.value)} /></Field>}
        {mode === 'rpe' && <Field label="RPE"><input className="pl-input" inputMode="decimal" value={rpe} onChange={e => setRpe(e.target.value)} placeholder={`${RPE_MIN}–${RPE_MAX}`} /></Field>}
        {mode === 'manual' && <Field label="Kg"><input className="pl-input" inputMode="decimal" value={kg} onChange={e => setKg(e.target.value)} /></Field>}
        {mode === 'range' && <>
          <Field label="Od (kg)" hint={pctOf(range[0]) ?? undefined}>
            <input className="pl-input" inputMode="decimal" value={rangeTxt[0] ?? numText(range[0])}
              onChange={e => typeRange(0, e.target.value)} onBlur={() => setRangeTxt(t => [null, t[1]])} />
          </Field>
          <Field label="Do (kg)" hint={pctOf(range[1]) ?? undefined}>
            <input className="pl-input" inputMode="decimal" value={rangeTxt[1] ?? numText(range[1])}
              onChange={e => typeRange(1, e.target.value)} onBlur={() => setRangeTxt(t => [t[0], null])} />
          </Field>
        </>}
      </div>
      {mode === 'range' && (
        <div className="pl-range">
          <Slider.Root className="pl-range-root" min={sMin} max={sMax} step={scale.step} minStepsBetweenThumbs={1}
            value={[Math.min(range[0], range[1]), Math.max(range[0], range[1])]}
            onValueChange={v => { setRangeTxt([null, null]); setRange([v[0], v[1]]) }}>
            <Slider.Track className="pl-range-track"><Slider.Range className="pl-range-fill" /></Slider.Track>
            <Slider.Thumb className="pl-range-thumb" aria-label="Donja granica kilaže" />
            <Slider.Thumb className="pl-range-thumb" aria-label="Gornja granica kilaže" />
          </Slider.Root>
          <div className="pl-range-scale" aria-hidden><span>{kgText(sMin)}</span><span>{kgText(sMax)} kg</span></div>
        </div>
      )}
      {mode === 'range' && <p className="pl-note">Lifter vidi raspon kao sivu sjenu u polju kg i upisuje stvarnu kilažu. Back-off serije računaju od kilaže koju lifter upiše.</p>}
      {mode === 'pct' && <p className="pl-note">Prati e1RM bloka; promjene top setova ne utječu na ovu seriju.</p>}
      {mode === 'rpe' && <p className="pl-note">Koristi ponavljanja ({row.reps ?? '–'}) i RPE ove serije.</p>}
      <div className="pl-preview">
        <span className="pl-eyebrow">Pregled</span>
        <strong>{!rpeOk ? `Upiši kg ili RPE ${RPE_MIN}–${RPE_MAX}` : `${preview.formula}${preview.kg != null && preview.kgMax == null ? ` → ${kgText(preview.kg)} kg` : ''}`}</strong>
      </div>
      <p className="pl-note">Izmjena vrijedi za ovu seriju. Serije koje se računaju iz nje automatski će se ažurirati.</p>
      <button type="button" className="tp-btn tp-btn--fill pl-wide" onClick={() => onApply(next)}>Primijeni na seriju</button>
    </PlDialog>
  )
}

// ── Nova vježba ───────────────────────────────────────────────────

type AddStep = 'cat' | 'list' | 'db' | 'form'

const formFor = (item: CatalogItem, db: DbExercise[]): NewExerciseForm => {
  const lift = isLiftGroup(item.group)
  return {
    item,
    exerciseId: findDbExercise(item, db)?.id ?? null,
    priority: lift ? (item.pct === 100 ? 'glavni' : 'sekundarni') : 'pomocna',
    method: lift ? 'fatigue' : 'flat',
    sets: lift ? 5 : 3,
    reps: lift ? 5 : 10,
    rpe: 8,
    kg: null,
    boReps: lift ? 5 : null,
    k: defaultK(item),
    drop: 10,
    level: null,
  }
}

export function AddExerciseDialog({ dayLabel, initial, nextLifts, nextWhen, dbExercises, settings, onAdd, onClose }: {
  dayLabel: string
  initial: CatalogItem | null
  nextLifts: Lift[]
  nextWhen: string | null
  dbExercises: DbExercise[]
  settings: Settings
  onAdd: (ex: PExercise) => void
  onClose: () => void
}) {
  const [step, setStep] = useState<AddStep>(initial ? 'form' : 'cat')
  const [cat, setCat] = useState<'SBD' | GroupId>(initial ? (isLiftGroup(initial.group) ? 'SBD' : initial.group) : 'SBD')
  const [form, setForm] = useState<NewExerciseForm | null>(initial ? formFor(initial, dbExercises) : null)
  const [txt, setTxt] = useState<Record<string, string>>({})
  const [from, setFrom] = useState<'list' | 'db'>('list')
  const [q, setQ] = useState('')
  const dbList = useMemo(() => {
    const t = q.trim().toLowerCase()
    const all = [...dbExercises].sort((a, b) => a.name.localeCompare(b.name, 'hr'))
    return (t ? all.filter(e => e.name.toLowerCase().includes(t) || e.category.toLowerCase().includes(t)) : all).slice(0, 80)
  }, [dbExercises, q])

  const pick = (item: CatalogItem, src: 'list' | 'db' = 'list') => { setForm(formFor(item, dbExercises)); setTxt({}); setFrom(src); setStep('form') }
  const overlap = (i: CatalogItem) => i.affects.filter(l => nextLifts.includes(l))

  const itemRow = (i: CatalogItem) => {
    const o = overlap(i)
    return (
      <button key={i.key} type="button" className="pl-cat-item" onClick={() => pick(i)}>
        <span className="pl-cat-name">{i.name}</span>
        <LevelBadge level={i.level} />
        <span className="pl-cat-mus">{i.muscles}</span>
        {o.length > 0 && nextWhen && <span className="pl-overlap"><ArrowUpRight size={12} />{o.join(' · ')} · {nextWhen.toLowerCase()}</span>}
        <Plus size={14} className="pl-cat-plus" aria-hidden />
      </button>
    )
  }

  const title = step === 'cat' ? 'Odaberi kategoriju' : step === 'list' ? (cat === 'SBD' ? 'SBD vježbe' : groupLabel(cat)) : step === 'db' ? 'Baza vježbi' : 'Nova vježba'

  return (
    <PlDialog open onClose={onClose} title={title} eyebrow={dayLabel} wide={step !== 'cat'}>
      {step === 'cat' && (
        <>
          <div className="pl-eyebrow">SBD vježbe</div>
          <button type="button" className="pl-cat-card sbd" onClick={() => { setCat('SBD'); setStep('list') }}>
            <strong>Čučanj · Bench press · Mrtvo dizanje</strong>
            <span>Natjecateljski liftovi i varijacije</span>
            <ChevronRight size={16} aria-hidden />
          </button>
          <div className="pl-eyebrow" style={{ marginTop: 16 }}>Mišićne skupine</div>
          <div className="pl-cat-grid">
            {ACC_GROUPS.map(g => (
              <button key={g} type="button" className="pl-cat-card" onClick={() => { setCat(g); setStep('list') }}>
                <strong>{groupLabel(g)}</strong>
                <span className="pl-cat-count">{itemsOf(g).length}</span>
              </button>
            ))}
          </div>
          <button type="button" className="pl-cat-card pl-gap" onClick={() => setStep('db')}>
            <strong>Sve vježbe iz baze</strong>
            <span className="pl-cat-count">{dbExercises.length}</span>
          </button>
        </>
      )}

      {step === 'db' && (
        <>
          <button type="button" className="pl-back" onClick={() => setStep('cat')}><ChevronLeft size={14} /> Sve kategorije</button>
          <input className="pl-input" placeholder="Traži po nazivu ili kategoriji" value={q} onChange={e => setQ(e.target.value)} autoFocus aria-label="Traži vježbu" />
          <div className="pl-cat-sec">
            {dbList.length === 0 && <span className="pl-muted">Nema vježbe s tim nazivom.</span>}
            {dbList.map(ex => {
              const it = describeExercise(ex)
              return (
                <button key={ex.id} type="button" className="pl-cat-item" onClick={() => pick(it, 'db')}>
                  <span className="pl-cat-name">{ex.name}</span>
                  <LevelBadge level={it.level} />
                  <span className="pl-cat-mus">{ex.category} · {groupLabel(it.group)}</span>
                  <Plus size={14} className="pl-cat-plus" aria-hidden />
                </button>
              )
            })}
          </div>
        </>
      )}

      {step === 'list' && (
        <>
          <button type="button" className="pl-back" onClick={() => setStep('cat')}><ChevronLeft size={14} /> Sve kategorije</button>
          {cat === 'SBD'
            ? LIFT_GROUPS.map(l => (
                <div key={l} className="pl-cat-sec">
                  <div className="pl-eyebrow">{groupLabel(l)}</div>
                  {itemsOf(l).map(itemRow)}
                </div>
              ))
            : <div className="pl-cat-sec">{itemsOf(cat).map(itemRow)}</div>}
        </>
      )}

      {step === 'form' && form && (() => {
        const groupId = form.item.group
        const lift = isLiftGroup(groupId)
        const groupItems = itemsOf(groupId).some(i => i.key === form.item.key) ? itemsOf(groupId) : [form.item, ...itemsOf(groupId)]
        const set = (patch: Partial<NewExerciseForm>) => setForm(f => (f ? { ...f, ...patch } : f))
        const numField = (name: keyof NewExerciseForm, label: string, hint?: string) => (
          <Field label={label} hint={hint}>
            <input className="pl-input" inputMode="decimal"
              value={txt[name] ?? numText(form[name] as number | null)}
              onChange={e => { const v = e.target.value; setTxt(t => ({ ...t, [name]: v })); set({ [name]: parseNum(v) } as Partial<NewExerciseForm>) }} />
          </Field>
        )
        const ex = exerciseFromForm(form)
        const res = resolveExercise(ex, settings)
        const e1 = calcOf(ex, settings).e1rm
        return (
          <>
            {!initial && <button type="button" className="pl-back" onClick={() => setStep(from)}><ChevronLeft size={14} /> {from === 'db' ? 'Baza vježbi' : cat === 'SBD' ? 'SBD vježbe' : groupLabel(cat as GroupId)}</button>}
            <div className="pl-grid2">
              <Field label="Grupa">
                <select className="pl-input" value={groupId} onChange={e => { const g = e.target.value as GroupId; const first = itemsOf(g)[0]; if (first) { setForm(formFor(first, dbExercises)); setTxt({}) } }}>
                  {GROUPS.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}
                </select>
              </Field>
              <Field label="Prioritet">
                <select className="pl-input" value={form.priority} onChange={e => set({ priority: e.target.value as Priority })}>
                  {PRIORITIES.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </Field>
              <Field label="Vježba">
                <select className="pl-input" value={form.item.key} onChange={e => { const it = CATALOG.find(i => i.key === e.target.value) ?? form.item; set({ item: it, exerciseId: findDbExercise(it, dbExercises)?.id ?? null, k: defaultK(it) }) }}>
                  {groupItems.map(i => <option key={i.key} value={i.key}>{i.name}</option>)}
                </select>
              </Field>
              <Field label="Metoda">
                <select className="pl-input" value={form.method} onChange={e => set({ method: e.target.value as ExerciseMethod })}>
                  {(['fatigue', 'fixed', 'flat'] as const).map(m => <option key={m} value={m}>{METHOD_LONG[m]}</option>)}
                </select>
              </Field>
              {numField('sets', 'Ukupno serija')}
              {numField('reps', 'Ponavljanja')}
              {numField('rpe', 'Ciljani RPE')}
              {numField('kg', form.method !== 'flat' ? 'Kg · 0 za auto top set' : hasLiftPct(ex) ? 'Kg · prazno za izračun' : 'Kg')}
              {form.method !== 'flat' && numField('boReps', 'Back-off ponavljanja')}
              {form.method === 'fatigue' && numField('k', 'Koeficijent zamora', lift ? `Raspon ${fmtFactor(K_RANGE[groupId as Lift].min)}–${fmtFactor(K_RANGE[groupId as Lift].max)}` : undefined)}
              {form.method === 'fixed' && numField('drop', 'Pad (%)')}
              <Field label="Zamor">
                <select className="pl-input" value={form.level ?? 'auto'} onChange={e => set({ level: e.target.value === 'auto' ? null : (Number(e.target.value) as Level) })}>
                  <option value="auto">Automatski · L{form.item.level}</option>
                  {([1, 2, 3] as const).map(l => <option key={l} value={l}>L{l} · {LEVEL_LABEL[l]}</option>)}
                </select>
              </Field>
            </div>
            <div className="pl-preview">
              <span className="pl-eyebrow">Pregled</span>
              {form.method === 'flat'
                ? <>
                    <strong>{ex.rows.length} × {form.reps ?? '–'}{form.rpe != null ? ` @${numText(form.rpe)}` : ''} · {res[0]?.kg != null ? `${kgText(res[0].kg)} kg` : 'bez kilaže'}</strong>
                    <span className="pl-muted">
                      Ista težina u svim serijama
                      {!hasLiftPct(ex) ? ''
                        : form.kg ? ' · ručna kilaža'
                        : e1 ? ` · iz e1RM-a varijacije ${kgText(e1)} kg (${fmtNum(itemPct(ex.item, settings) ?? 100, 1)} %) i RPE tablice`
                        : ' · nema e1RM-a: upiši kg ili e1RM u postavkama bloka'}
                    </span>
                  </>
                : <>
                    <ul className="pl-preview-list">
                      {ex.rows.map((r, i) => (
                        <li key={i}><span>{r.kind === 'top' ? 'Top set' : `Back-off ${i}`}</span><b>{r.reps ?? '–'} × {res[i]?.kg != null ? `${kgText(res[i].kg)} kg` : '–'}</b></li>
                      ))}
                    </ul>
                    <span className="pl-muted">
                      {form.kg ? 'Ručni top set' : e1 ? `Iz e1RM-a · ${kgText(e1)} kg` : 'Nema e1RM-a: upiši kg top seta ili e1RM u postavkama bloka'}
                      {form.method === 'fatigue'
                        ? ' · Prvi back-off koristi K, drugi K × 0,97, treći K × 0,97². Za svako dodatno ponavljanje još × 0,97.'
                        : ` · Svaki back-off je top set × ${fmtFactor(1 - (form.drop ?? 10) / 100)}.`}
                    </span>
                  </>}
            </div>
            <button type="button" className="tp-btn tp-btn--fill pl-wide" disabled={!form.sets || form.sets < 1}
              onClick={() => onAdd(exerciseFromForm({ ...form, sets: Math.max(1, Math.round(form.sets)) }))}>Primijeni</button>
          </>
        )
      })()}
    </PlDialog>
  )
}

// ── Kopiraj dan / tjedan ──────────────────────────────────────────

export type CopyTarget = { block: PBlock; weekIdx: number; dayIdx: number }

export function CopyTargetDialog({ mode, sourceLabel, blocks, current, athleteName, initialWeek, initialDay, loadTarget, onConfirm, onClose }: {
  mode: 'day' | 'week'
  sourceLabel: string
  blocks: BlockListItem[]
  current: PBlock
  athleteName: string
  initialWeek: number
  initialDay: number
  loadTarget: (id: string) => Promise<PBlock>
  onConfirm: (t: CopyTarget) => Promise<void>
  onClose: () => void
}) {
  const [target, setTarget] = useState<PBlock>(current)
  const [weekIdx, setWeekIdx] = useState(initialWeek)
  const [dayIdx, setDayIdx] = useState(initialDay)
  const [loading, setLoading] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  const pickBlock = async (id: string) => {
    if (id === target.id) return
    setLoading(true)
    try {
      const b = id === current.id ? current : await loadTarget(id)
      setTarget(b); setWeekIdx(0); setDayIdx(0); setConfirm(false)
    } finally { setLoading(false) }
  }

  const week = target.weeks[weekIdx]
  const day = week?.days[dayIdx]
  const sets = mode === 'day' ? (day ? daySets(day) : 0) : (week ? week.days.reduce((n, d) => n + daySets(d), 0) : 0)
  const locked = mode === 'day' ? (day ? dayLocked(day) : false) : (week ? week.days.some(dayLocked) : false)
  const destLabel = `${target.name} / W${week?.number ?? '–'}${mode === 'day' && day ? ` / D${dayIdx + 1} · ${day.dayName}` : ''}`
  const valid = !!week && (mode === 'week' || !!day) && !locked && !loading

  return (
    <PlDialog open onClose={onClose} title={mode === 'day' ? 'Kopiraj dan' : 'Kopiraj tjedan'}>
      <div className="pl-source"><span className="pl-eyebrow">Izvor</span><strong>{sourceLabel}</strong></div>
      {!confirm ? (
        <>
          <Field label="Odredišni blok">
            <select className="pl-input" value={target.id} onChange={e => pickBlock(e.target.value)} disabled={loading}>
              {blocks.map((b, i) => <option key={b.id} value={b.id}>{i + 1}. {b.name} · {athleteName}</option>)}
            </select>
          </Field>
          <div className="pl-grid2">
            <Field label="Odredišni tjedan">
              <select className="pl-input" value={weekIdx} onChange={e => { setWeekIdx(Number(e.target.value)); setDayIdx(0) }}>
                {target.weeks.map((w, i) => <option key={w.weekId} value={i}>W{w.number}{isDeload(target, w.number) ? ' · Deload' : ''}</option>)}
              </select>
            </Field>
            {mode === 'day' && (
              <Field label="Odredišni dan">
                <select className="pl-input" value={dayIdx} onChange={e => setDayIdx(Number(e.target.value))}>
                  {(week?.days ?? []).map((d, i) => <option key={d.workoutId} value={i}>D{i + 1} · {d.dayName}</option>)}
                </select>
              </Field>
            )}
          </div>
          {loading ? <p className="pl-note">Učitavam blok…</p>
            : !week ? <p className="pl-note warn">Odredišni blok nema tjedana.</p>
            : locked ? <p className="pl-note warn">Odredište ima započeti trening. Odaberi drugo odredište.</p>
            : <p className="pl-note">Na odredištu je {sets} serija. {mode === 'day' ? 'Zamijenit ćeš samo odabrani dan.' : 'Zamijenit ćeš sve dane i bilješku tjedna.'}
                {target.id !== current.id ? ' Kilaže se računaju iz e1RM-a odredišnog bloka.' : ''}</p>}
          <button type="button" className="tp-btn tp-btn--fill pl-wide" disabled={!valid} onClick={() => setConfirm(true)}>Provjeri odredište</button>
        </>
      ) : (
        <>
          <div className="pl-confirm">
            <div className="pl-eyebrow">Potvrdi zamjenu</div>
            <strong>{destLabel}</strong>
            <p>Postojeći sadržaj odredišta bit će zamijenjen.</p>
          </div>
          <div className="pl-actions">
            <button type="button" className="tp-btn" onClick={() => setConfirm(false)} disabled={busy}>Natrag</button>
            <button type="button" className="tp-btn tp-btn--fill" disabled={busy}
              onClick={async () => { setBusy(true); try { await onConfirm({ block: target, weekIdx, dayIdx }) } finally { setBusy(false) } }}>
              {busy ? 'Spremam…' : 'Zamijeni i spremi'}
            </button>
          </div>
        </>
      )}
    </PlDialog>
  )
}

// ── Kartica vježbe (klik na L oznaku) ─────────────────────────────

export function ExerciseInfoDialog({ name, item, level, method, k, impact, onFatigueHelp, onSettings, onClose }: {
  name: string; item: CatalogItem; level: Level; method: ExerciseMethod | null; k: number
  impact: { when: string; text: string; hit: boolean }
  onFatigueHelp: () => void; onSettings: (() => void) | null; onClose: () => void
}) {
  const kOn = method === 'fatigue'
  const lift = volumeGroup(item.group)
  return (
    <PlDialog open onClose={onClose} title={name} eyebrow={`${lift !== 'ACC' ? lift : groupLabel(item.group)}${method ? ` · ${METHOD_LABEL[method]}` : ''}`}>
      <dl className="pl-info">
        <div><dt className="tp-label">Mišići</dt><dd>{item.muscles || '—'}</dd></div>
        <div><dt className="tp-label">Zamor</dt><dd><LevelBadge level={level} full /></dd></div>
        <div>
          <dt className="tp-label">Koeficijent K</dt>
          <dd><b>{fmtFactor(k)}</b>{!kOn && <small>neaktivan</small>}</dd>
        </div>
        <div>
          <dt className="tp-label">Mogući utjecaj{impact.when ? ` · ${impact.when}` : ''}</dt>
          <dd className={impact.hit ? 'hit' : ''}>{impact.hit ? impact.text : impact.when ? 'Bez očekivanog preklapanja' : 'Nema SBD treninga u iduća 3 dana'}</dd>
        </div>
      </dl>
      <p className="pl-note">{kOn
        ? 'K vrijedi za back-offove ove vježbe. Mijenjaš ga pod •••.'
        : 'Oznaka „neaktivan” znači da vježba ne koristi metodu „Prema zamoru”, pa K trenutačno ne utječe na kilaže.'}</p>
      <div className="pl-actions">
        <button type="button" className="tp-btn" onClick={onFatigueHelp}>Što znače L1–L3?</button>
        {onSettings && <button type="button" className="tp-btn tp-btn--fill" onClick={onSettings}>Postavke vježbe</button>}
      </div>
    </PlDialog>
  )
}

// ── Procjena zamora ───────────────────────────────────────────────

/** Izvori iz Walterovog planera; link vodi na PubMed pretragu po naslovu rada. */
const RESEARCH: { label: string; title: string }[] = [
  { label: 'Blizina otkaza i zamor', title: 'Effects of Resistance Training to Muscle Failure on Acute Fatigue: A Systematic Review and Meta-Analysis' },
  { label: 'Oporavak nakon rada do otkaza', title: 'Time course of recovery following resistance training leading or not to failure' },
  { label: 'Opterećenje kralježnice pri veslanju', title: 'Comparison of different rowing exercises: trunk muscle activation and lumbar spine motion, load, and stiffness' },
]
const pubmed = (title: string) => `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(title)}`

export function FatigueInfoDialog({ onClose }: { onClose: () => void }) {
  return (
    <PlDialog open onClose={onClose} title="Procjena zamora" eyebrow="Kako čitati levele?">
      <p className="pl-text">Trenerska procjena za poznatu vježbu, oko 3 serije @7–8. Studije ne daju validiranu ljestvicu za pojedine vježbe.</p>
      <ul className="pl-levels">
        <li><LevelBadge level={1} full /> Uglavnom lokalni rad ili stabilan oslonac.</li>
        <li><LevelBadge level={2} full /> Više mišića ili veća potreba za stabilizacijom.</li>
        <li><LevelBadge level={3} full /> Zahtjevan rad trupa, velikih skupina ili izražen ekscentrični rad.</li>
      </ul>
      <p className="pl-text"><ArrowUpRight size={13} style={{ verticalAlign: '-2px' }} /> označava moguće preklapanje s prvim SBD treningom u iduća tri dana. L1 i L2 ostaju u izboru za preporuke, L3 s preklapanjem samo u katalogu.</p>
      <p className="pl-text">Prednost imaju skupine s manje ACC serija. Više serija, rad blizu otkaza i nova vježba mogu povećati zamor. Level prilagodi ručno pod •••.</p>
      <div className="pl-research">
        <span className="tp-label">Istraživanja</span>
        {RESEARCH.map(r => (
          <a key={r.label} className="pl-link" href={pubmed(r.title)} target="_blank" rel="noopener noreferrer" title={r.title}>
            {r.label} <ExternalLink size={12} aria-hidden />
          </a>
        ))}
      </div>
    </PlDialog>
  )
}

// ── Pomoćne po skupinama ──────────────────────────────────────────

export type AccRow = { group: GroupId; perDay: number[]; total: number; names: string[] }

export function AccDialog({ weekNumber, days, rows, onClose }: {
  weekNumber: number; days: { label: string; name: string }[]; rows: AccRow[]; onClose: () => void
}) {
  const sorted = [...rows].sort((a, b) => b.total - a.total)
  const dayTotals = days.map((_, i) => rows.reduce((s, r) => s + (r.perDay[i] ?? 0), 0))
  const total = dayTotals.reduce((s, n) => s + n, 0)
  return (
    <PlDialog open onClose={onClose} title={`Pomoćne serije · W${weekNumber}`} eyebrow="Po mišićnim skupinama" wide={days.length > 4}>
      <div className="pl-acc-wrap">
        <table className="pl-acc-t">
          <thead>
            <tr>
              <th scope="col">Skupina</th>
              {days.map(d => <th key={d.label} scope="col" title={d.name}>{d.label}</th>)}
              <th scope="col">Tjedno</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map(r => (
              <tr key={r.group} className={r.total ? '' : 'zero'}>
                <th scope="row"><span>{groupLabel(r.group)}</span>{r.names.length > 0 && <small>{r.names.join(', ')}</small>}</th>
                {days.map((d, i) => <td key={d.label}>{r.perDay[i] || '–'}</td>)}
                <td className="sum">{r.total}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Ukupno</th>
              {dayTotals.map((n, i) => <td key={days[i].label}>{n}</td>)}
              <td className="sum">{total}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="pl-note">Svaka serija broji se jednom, prema skupini odabranoj za vježbu. Pomoćne se vode zasebno od SQ, BP i DL.</p>
    </PlDialog>
  )
}

// ── Priručnik ─────────────────────────────────────────────────────

const RPES = ['5', '6', '7', '8', '9', '10'] as const

/** Postotak e1RM-a (pon. 1–7, RPE 5–10), ista tablica kojom planer računa. */
function RpeTable() {
  return (
    <div className="pl-hb-rpe">
      <span className="tp-label">Postotak e1RM-a · top set i ravne serije varijacija</span>
      <table>
        <thead><tr><th scope="col">Pon.</th>{RPES.map(r => <th key={r} scope="col">@{r}</th>)}</tr></thead>
        <tbody>
          {Array.from({ length: TABLE_MAX_REPS }, (_, i) => (
            <tr key={i}><th scope="row">{i + 1}</th>{RPES.map(r => <td key={r}>{fmtNum(RPE_TABLE[r][i], 1)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function HandbookDialog({ onOpenPdf, onClose }: { onOpenPdf: (page?: number) => void; onClose: () => void }) {
  const [open, setOpen] = useState<string | null>('05')
  return (
    <PlDialog open onClose={onClose} title="Priručnik" eyebrow="Programiranje blokova" wide>
      <div className="pl-hb">
        {CHAPTERS.map(c => (
          <div key={c.no} className={'pl-hb-ch' + (open === c.no ? ' on' : '')}>
            <button type="button" className="pl-hb-head" aria-expanded={open === c.no} onClick={() => setOpen(o => (o === c.no ? null : c.no))}>
              <span className="pl-hb-no">{c.no}</span>
              <span className="pl-hb-t">{c.title}</span>
              <ChevronRight size={14} className="pl-hb-car" aria-hidden />
            </button>
            <Collapse open={open === c.no}>
              <div className="pl-hb-body">
                <ul>{c.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
                {c.table === 'rpe' && <RpeTable />}
                <button type="button" className="pl-link" onClick={() => onOpenPdf(c.page)}>PDF · str. {c.page} <ExternalLink size={12} /></button>
              </div>
            </Collapse>
          </div>
        ))}
      </div>
      <button type="button" className="tp-btn pl-wide" onClick={() => onOpenPdf()}>Otvori cijeli PDF <ExternalLink size={13} /></button>
    </PlDialog>
  )
}
