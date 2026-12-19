'use client'
// ───────────────────────────────────────────────────────────
// Walterov planer u klasičnom editoru (admin → Upisivanje treninga).
// AthletePanel ostaje kakav je bio; ovaj hook mu daje dodatke:
//   • e1RM po liftu i deload tjedne (blocks.planner) uz KPI-je liftera
//   • serije s top setom iz e1RM-a, back-offom po K i formulama (plan-store)
//   • tjedni volumen, prijedloge pomoćnih, opis vježbe i mogući utjecaj
//   • katalog vježbi, kopiju dana/tjedna u drugi blok, ispis tjedna, priručnik
// Promjene se spremaju same, preko /api/admin/planer.
// ───────────────────────────────────────────────────────────
import './planer.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, ExternalLink, SlidersHorizontal } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { toast } from '@/components/ui/toast'
import { confirmDialog } from '@/components/ui/confirm'
import { Num } from '@/components/ui/num'
import type { Block, BlockSummary, Exercise, Week, Workout, WorkoutExercise } from '../../training/types'
import { PlannerSlotsCtx, type PlannerSlots } from '../../training/planner-slots'
import type { Lift, SetRow } from '@/lib/block-programming'
import { dbName, type CatalogItem, type DbExercise } from './catalog'
import { accByDay, dayRefs, impactOfWe, itemOfWe, metaOf, suggestionsForDay } from './classic'
import {
  loadBlock, loadLifterMaxes, savePayload, hasChanges, writeOf, replaceDay, defaultK,
  type PBlock, type PExercise, type Settings, type BlockListItem,
} from './model'
import { PlanStore } from './plan-store'
import {
  BlockSettingsDialog, ExerciseSettingsDialog, FormulaDialog, AddExerciseDialog, CopyTargetDialog,
  FatigueInfoDialog, ExerciseInfoDialog, AccDialog, HandbookDialog, type CopyTarget,
} from './dialogs'
import { PortalCtx } from './ui'
import { WalterCtx, type WalterApi } from './walter-ctx'
import { PlanSets, ExerciseMeta, ExerciseTools, WeekContent, WeekMenu, DaySuggestions, PrintWeek, FocusAnchor } from './parts'
import { FocusBus } from './focus'

const supabase = createClient()
const LIFTS: Lift[] = ['SQ', 'BP', 'DL']
const NO_SETTINGS: Settings = { e1rm: { SQ: null, BP: null, DL: null }, deload: [] }

async function postApi(path: string, body: unknown): Promise<{ data?: any; error?: string }> {
  const { data: { session } } = await supabase.auth.getSession()
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify(body) })
  return res.json().catch(() => ({ error: `HTTP ${res.status}` }))
}

const num = (v: unknown): number | null => {
  if (v == null || v === '') return null
  const n = typeof v === 'number' ? v : parseFloat(String(v))
  return Number.isFinite(n) ? n : null
}

/** Redak vježbe u stanju editora (lokalno, bez mreže). */
const patchWe = (b: Block | null, weId: string, data: Partial<WorkoutExercise>): Block | null => (b ? {
  ...b,
  weeks: b.weeks?.map(w => ({
    ...w,
    workouts: w.workouts?.map(wo => (wo.workout_exercises?.some(e => e.id === weId)
      ? { ...wo, workout_exercises: wo.workout_exercises!.map(e => (e.id === weId ? { ...e, ...data } : e)) }
      : wo)),
  })),
} : b)

type Cfg = { blockId: string; settings: Settings; column: boolean; stored: boolean }

type Dlg =
  | { kind: 'settings' } | { kind: 'handbook' } | { kind: 'fatigue' }
  | { kind: 'acc'; week: Week }
  | { kind: 'info'; we: WorkoutExercise; workout: Workout }
  | { kind: 'exSettings'; we: WorkoutExercise; workout: Workout }
  | { kind: 'formula'; we: WorkoutExercise; workout: Workout; index: number }
  | { kind: 'add'; workout: Workout; item: CatalogItem | null }
  | { kind: 'copy'; mode: 'day' | 'week'; source: PBlock; weekIdx: number; dayIdx: number }

export function useWalter({ athlete, block, setBlock, allBlocks, exercises, reload, deleteExercise }: {
  athlete: { id: string; full_name: string }
  block: Block | null
  setBlock: React.Dispatch<React.SetStateAction<Block | null>>
  allBlocks: BlockSummary[]
  exercises: Exercise[]
  /** ponovno učitaj blok u editor (viewBlock) */
  reload: (blockId: string) => Promise<void>
  deleteExercise: (weId: string) => Promise<void> | void
}) {
  const [cfg, setCfg] = useState<Cfg | null>(null)
  const [dlg, setDlg] = useState<Dlg | null>(null)
  const [print, setPrint] = useState<{ block: PBlock; week: PBlock['weeks'][number] } | null>(null)
  const [portal, setPortal] = useState<HTMLElement | null>(null)
  const pdfUrl = useRef<string | null>(null)

  const cfgRef = useRef(cfg)
  cfgRef.current = cfg
  const blockRef = useRef(block)
  blockRef.current = block

  const rootRef = useCallback((el: HTMLElement | null) => { setPortal((el?.closest('.lwl-admin-os') as HTMLElement | null) ?? null) }, [])
  const dbExercises: DbExercise[] = useMemo(() => exercises.map(e => ({ id: e.id, name: e.name, category: e.category })), [exercises])
  const maxes = useCallback(() => loadLifterMaxes(supabase, athlete.id), [athlete.id])

  const storeRef = useRef<PlanStore | null>(null)
  if (!storeRef.current) {
    storeRef.current = new PlanStore({
      db: supabase,
      blockId: () => blockRef.current?.id ?? null,
      settings: () => cfgRef.current?.settings ?? NO_SETTINGS,
      pendingPlanner: () => {
        const c = cfgRef.current
        return c && c.column && !c.stored && c.blockId === blockRef.current?.id ? { v: 1, ...c.settings } : null
      },
      plannerSaved: saved => setCfg(c => (c ? { ...c, stored: saved || c.stored, column: saved ? c.column : false } : c)),
      post: body => postApi('/api/admin/planer', body),
      patchLocal: (weId, data) => setBlock(b => patchWe(b, weId, data)),
      refreshRow: async weId => {
        const { data } = await supabase.from('workout_exercises').select('*, exercise:exercises(*)').eq('id', weId).maybeSingle()
        if (data) setBlock(b => patchWe(b, weId, data as Partial<WorkoutExercise>))
        return (data?.exercise_id as string | undefined) ?? null
      },
    })
  }
  const store = storeRef.current

  // postavke bloka: e1RM i deload iz blocks.planner, inače 1RM-ovi liftera
  useEffect(() => {
    if (!block) { setCfg(null); return }
    if (cfgRef.current?.blockId === block.id) return
    let off = false
    const raw = block as Block & { planner?: any }
    const column = 'planner' in raw
    const stored = column && raw.planner?.v === 1 ? raw.planner : null
    ;(async () => {
      const e1rm = stored?.e1rm ? { SQ: num(stored.e1rm.SQ), BP: num(stored.e1rm.BP), DL: num(stored.e1rm.DL) } : await maxes()
      const deload = Array.isArray(stored?.deload) ? stored.deload.filter((n: unknown) => typeof n === 'number') : []
      if (!off) setCfg({ blockId: block.id, settings: { e1rm, deload }, column, stored: !!stored })
    })()
    return () => { off = true }
  }, [block, maxes])

  // nespremljene serije: upozori prije zatvaranja stranice
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (store.hasPending()) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [store])

  const settings = cfg?.blockId === block?.id && cfg ? cfg.settings : NO_SETTINGS
  const weeks = useMemo(() => block?.weeks ?? [], [block])
  const refs = useMemo(() => dayRefs(weeks), [weeks])

  /** Blok u obliku planera (sa serijama), s postavkama koje editor koristi. */
  const loadCurrent = useCallback(async (): Promise<PBlock | null> => {
    const b = blockRef.current
    if (!b) return null
    await store.flush()
    try {
      const pb = await loadBlock(supabase, b.id, maxes)
      const c = cfgRef.current
      if (c && c.blockId === b.id) pb.settings = c.settings
      return pb
    } catch (e: any) {
      toast.error(`Blok se nije učitao: ${e.message}`)
      return null
    }
  }, [store, maxes])

  // ── radnje ──
  const openExerciseSettings = useCallback(async (we: WorkoutExercise, workout: Workout) => {
    const ex = await store.ensure(we, workout)
    if (!ex) { toast.error('Serije se nisu učitale.'); return }
    if (ex.locked) { toast.info('Vježba je započeta. Metoda i K se ne mijenjaju.'); return }
    setDlg({ kind: 'exSettings', we, workout })
  }, [store])

  const copyTo = useCallback(async (mode: 'day' | 'week', weekId: string, workoutId?: string) => {
    const pb = await loadCurrent()
    if (!pb) return
    const weekIdx = pb.weeks.findIndex(w => w.weekId === weekId)
    const dayIdx = workoutId ? pb.weeks[weekIdx]?.days.findIndex(d => d.workoutId === workoutId) ?? 0 : 0
    if (weekIdx < 0) return
    setDlg({ kind: 'copy', mode, source: pb, weekIdx, dayIdx: Math.max(0, dayIdx) })
  }, [loadCurrent])

  const printWeek = useCallback(async (week: Week) => {
    const pb = await loadCurrent()
    const pw = pb?.weeks.find(w => w.weekId === week.id)
    if (pb && pw) setPrint({ block: pb, week: pw })
  }, [loadCurrent])

  useEffect(() => {
    if (!print) return
    const html = document.documentElement
    const done = () => { html.classList.remove('pl-printing'); setPrint(null) }
    html.classList.add('pl-printing')
    window.addEventListener('afterprint', done, { once: true })
    const t = window.setTimeout(() => window.print(), 60)
    return () => { window.clearTimeout(t); window.removeEventListener('afterprint', done); html.classList.remove('pl-printing') }
  }, [print])

  const openPdf = async (page?: number) => {
    const win = window.open('', '_blank')
    try {
      if (!pdfUrl.current) {
        const { data: { session } } = await supabase.auth.getSession()
        const res = await fetch('/api/admin/prirucnik', { headers: { Authorization: `Bearer ${session?.access_token}` } })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        pdfUrl.current = URL.createObjectURL(await res.blob())
      }
      const url = pdfUrl.current + (page ? `#page=${page}` : '')
      if (win) win.location.href = url
      else window.location.assign(url)
    } catch (e: any) {
      win?.close()
      toast.error(`Priručnik se nije otvorio: ${e.message}`)
    }
  }
  useEffect(() => () => { if (pdfUrl.current) URL.revokeObjectURL(pdfUrl.current) }, [])

  /** e1RM i deload: spremi postavke i preračunaj automatske serije cijelog bloka. */
  const applySettings = async (next: Settings) => {
    const b = blockRef.current
    if (!b) return
    const pb = await loadCurrent()
    if (!pb) return
    pb.settings = next
    const payload = savePayload(pb)
    if (hasChanges(payload)) {
      const res = await postApi('/api/admin/planer', { action: 'save', ...payload })
      if (res?.error) { toast.error(`Greška pri spremanju: ${res.error}`); return }
      if (res?.data?.plannerSaved === false || !pb.plannerColumn) toast.error('e1RM i deload nisu spremljeni u bazu: nedostaje stupac blocks.planner. Kilaže su preračunate.')
      if (res?.data?.skipped?.length) toast.info(`Započeti treninzi se ne mijenjaju (${res.data.skipped.length}).`)
    }
    setCfg({ blockId: b.id, settings: next, column: pb.plannerColumn, stored: pb.plannerColumn })
    store.reset()
    await reload(b.id)
    setDlg(null)
    toast.success('Postavke bloka spremljene')
  }

  const addExercise = async (workout: Workout, ex: PExercise) => {
    const b = blockRef.current
    if (!b) return
    await store.flush()
    const order = (workout.workout_exercises?.length ?? 0) + 1
    const c = cfgRef.current
    const planner = c && c.column && !c.stored && c.blockId === b.id ? { v: 1, ...c.settings } : null
    const res = await postApi('/api/admin/planer', {
      action: 'save', blockId: b.id, name: null, planner, weeks: [], deletes: [],
      upserts: [{
        uid: ex.uid, weId: null, workoutId: workout.id, exerciseId: ex.exerciseId,
        create: ex.exerciseId ? null : { name: dbName(ex.item), category: ex.item.category },
        ...writeOf(ex, settings, order),
      }],
    })
    if (res?.error) { toast.error(`Vježba nije dodana: ${res.error}`); return }
    if (res?.data?.skipped?.length) { toast.info('Trening je završen. Vježba nije dodana.'); return }
    if (planner) setCfg(cc => (cc ? { ...cc, stored: res.data?.plannerSaved !== false } : cc))
    const id: string | undefined = res?.data?.ids?.[ex.uid]
    const { data: row } = id ? await supabase.from('workout_exercises').select('*, exercise:exercises(*)').eq('id', id).maybeSingle() : { data: null }
    if (!row) { toast.error('Vježba je dodana, ali se nije učitala. Osvježi stranicu.'); return }
    setBlock(bb => (bb ? {
      ...bb,
      weeks: bb.weeks?.map(w => ({ ...w, workouts: w.workouts?.map(wo => (wo.id === workout.id ? { ...wo, workout_exercises: [...(wo.workout_exercises ?? []), row as WorkoutExercise] } : wo)) })),
    } : bb))
    store.seed(row as WorkoutExercise, workout, { ...ex, weId: id!, exerciseId: (row as WorkoutExercise).exercise_id })
    setDlg(null)
    toast.success(`Dodano: ${ex.item.name}`)
  }

  const runCopy = async (mode: 'day' | 'week', src: PBlock, srcWeek: number, srcDay: number, t: CopyTarget) => {
    const sw = src.weeks[srcWeek]
    const target = structuredClone(t.block)
    const tw = target.weeks[t.weekIdx]
    if (!sw || !tw) return
    if (mode === 'day') {
      const td = tw.days[t.dayIdx]
      if (td && sw.days[srcDay]) replaceDay(target, td, sw.days[srcDay].exercises)
    } else {
      sw.days.forEach((sd, i) => { if (tw.days[i]) replaceDay(target, tw.days[i], sd.exercises) })
      tw.notes = sw.notes
    }
    const payload = savePayload(target)
    if (hasChanges(payload)) {
      const res = await postApi('/api/admin/planer', { action: 'save', ...payload })
      if (res?.error) { toast.error(`Kopija nije spremljena: ${res.error}`); return }
    }
    const missing = mode === 'week' ? sw.days.length - tw.days.length : 0
    toast.success(`Kopirano u ${target.name} / W${tw.number}${missing > 0 ? ` (bez ${missing} dana kojih nema na odredištu)` : ''}`)
    setDlg(null)
    if (target.id === blockRef.current?.id) {
      store.reset()
      await reload(target.id)
    }
  }

  // ── kontekst i utori ──
  const focus = useMemo(() => new FocusBus(), [])
  // "W3 · Ponedjeljak · Čučanj. Broj serija koje će se ukloniti: 6."
  const confirmRemove = useCallback((we: WorkoutExercise, workout: Workout) => {
    const wk = weeks.find(x => (x.workouts ?? []).some(d => d.id === workout.id))
    const sets = store.snapshot(we.id).ex?.rows.length ?? we.planned_sets ?? 0
    return confirmDialog({
      title: 'Ukloniti vježbu?',
      description: `${wk ? `W${wk.week_number} · ` : ''}${workout.day_name} · ${we.exercise?.name ?? 'Vježba'}. Broj serija koje će se ukloniti: ${sets}.`,
      confirmLabel: 'Potvrdi uklanjanje',
      cancelLabel: 'Odustani',
      destructive: true,
    })
  }, [weeks, store])
  const removeExercise = useCallback(async (we: WorkoutExercise, workout: Workout) => {
    if (!(await confirmRemove(we, workout))) return
    await store.flush()
    await deleteExercise(we.id)
    store.forget(we.id)
  }, [store, deleteExercise, confirmRemove])
  const deloadSet = useMemo(() => new Set(settings.deload), [settings.deload])
  const api: WalterApi = useMemo(() => ({
    store,
    focus,
    settings,
    weeks,
    refs,
    isDeload: n => deloadSet.has(n),
    openFatigue: () => setDlg({ kind: 'fatigue' }),
    openInfo: (we, workout) => setDlg({ kind: 'info', we, workout }),
    openFormula: (we, workout, index) => setDlg({ kind: 'formula', we, workout, index }),
    openExerciseSettings: (we, workout) => { openExerciseSettings(we, workout) },
    openAdd: (workout, item) => setDlg({ kind: 'add', workout, item }),
    removeExercise: (we, workout) => { void removeExercise(we, workout) },
    openAcc: week => setDlg({ kind: 'acc', week }),
    copyDayToBlock: workout => { copyTo('day', workout.week_id, workout.id) },
    copyWeekToBlock: week => { copyTo('week', week.id) },
    printWeek: week => { printWeek(week) },
  }), [store, focus, settings, weeks, refs, deloadSet, openExerciseSettings, removeExercise, copyTo, printWeek])

  const apiRef = useRef(api)
  apiRef.current = api
  const slots: PlannerSlots = useMemo(() => ({
    weekTag: week => (apiRef.current.isDeload(week.week_number) ? 'Deload' : null),
    weekMenu: week => <WeekMenu week={week} />,
    weekContent: (week, days) => <WeekContent week={week} days={days} />,
    anchor: (kind, id, ctl) => <FocusAnchor kind={kind} id={id} ctl={ctl} />,
    addExercise: workout => apiRef.current.openAdd(workout, null),
    dayBody: workout => <DaySuggestions workout={workout} />,
    copyDayToBlock: workout => apiRef.current.copyDayToBlock(workout),
    exerciseMeta: (we, workout) => <ExerciseMeta we={we} workout={workout} />,
    exerciseTools: (we, workout) => <ExerciseTools we={we} workout={workout} />,
    planCell: (we, workout, field, raw) => store.cell(we, workout, field, raw, !!metaOf(we)),
    sets: (we, workout, fallback) => <PlanSets we={we} workout={workout} fallback={fallback} />,
  }), [store])

  // ── zaglavlje i traka bloka ──
  const e1rmBoxes = block ? (
    <button type="button" className="pl-kpi" onClick={() => setDlg({ kind: 'settings' })} title="Postavke bloka: e1RM i deload">
      {LIFTS.map(l => (
        <span key={l}>
          <b>{settings.e1rm[l] != null ? <Num value={settings.e1rm[l]!} locales="hr-HR" /> : '—'}</b>
          <small>{l} E1RM</small>
        </span>
      ))}
    </button>
  ) : null

  const barButtons = block ? (
    <>
      <button onClick={() => setDlg({ kind: 'settings' })} className="block-action-btn" title="e1RM po liftu i deload tjedni">
        <SlidersHorizontal size={13} /><span className="block-btn-label"> POSTAVKE</span>
      </button>
      <button onClick={() => setDlg({ kind: 'handbook' })} className="block-action-btn" title="Priručnik: programiranje blokova">
        <BookOpen size={13} /><span className="block-btn-label"> PRIRUČNIK</span>
      </button>
      <button onClick={() => { void openPdf() }} className="block-action-btn" title="Walterov PDF: programiranje bloka (nova kartica)">
        <ExternalLink size={13} /><span className="block-btn-label"> PDF</span>
      </button>
    </>
  ) : null

  // ── prozori ──
  const blockList: BlockListItem[] = useMemo(() => [...allBlocks].reverse().map(b => ({ id: b.id, name: b.name, status: b.status, start_date: b.start_date })), [allBlocks])
  const snapEx = (we: WorkoutExercise) => store.snapshot(we.id).ex

  const overlay = (
    <>
      {print && <PrintWeek block={print.block} week={print.week} athleteName={athlete.full_name} />}
      {dlg?.kind === 'settings' && block && (
        <BlockSettingsDialog athleteName={athlete.full_name} settings={settings} plannerColumn={cfg?.column ?? true}
          weekNumbers={(block.weeks ?? []).map(w => w.week_number)} onApply={applySettings} onClose={() => setDlg(null)} />
      )}
      {dlg?.kind === 'handbook' && <HandbookDialog onOpenPdf={openPdf} onClose={() => setDlg(null)} />}
      {dlg?.kind === 'fatigue' && <FatigueInfoDialog onClose={() => setDlg(null)} />}
      {dlg?.kind === 'acc' && (() => {
        const week = weeks.find(w => w.id === dlg.week.id) ?? dlg.week
        const acc = accByDay(week)
        return <AccDialog weekNumber={week.week_number} days={acc.days} rows={acc.rows} onClose={() => setDlg(null)} />
      })()}
      {dlg?.kind === 'info' && (() => {
        // svježi redak iz editora (naziv, set_plan), ako se u međuvremenu promijenio
        const workout = weeks.flatMap(w => w.workouts ?? []).find(d => d.id === dlg.workout.id) ?? dlg.workout
        const we = workout.workout_exercises?.find(e => e.id === dlg.we.id) ?? dlg.we
        const ex = snapEx(we)
        const meta = metaOf(we)
        const item = ex?.item ?? itemOfWe(we)
        const level = (ex?.level ?? meta?.level ?? item.level) as 1 | 2 | 3
        const editable = !workout.completed && !ex?.locked
        return (
          <ExerciseInfoDialog name={we.exercise?.name ?? item.name} item={item} level={level}
            method={ex?.method ?? meta?.method ?? null} k={ex?.k ?? meta?.k ?? defaultK(item)}
            impact={impactOfWe(refs, workout, we)}
            onFatigueHelp={() => setDlg({ kind: 'fatigue' })}
            onSettings={editable ? () => { void openExerciseSettings(we, workout) } : null}
            onClose={() => setDlg(null)} />
        )
      })()}
      {dlg?.kind === 'exSettings' && snapEx(dlg.we) && (
        <ExerciseSettingsDialog ex={snapEx(dlg.we)!} settings={settings} dbExercises={dbExercises} onClose={() => setDlg(null)}
          onRemove={async () => {
            if (!(await confirmRemove(dlg.we, dlg.workout))) return
            await store.flush()
            await deleteExercise(dlg.we.id)
            store.forget(dlg.we.id)
            setDlg(null)
          }}
          onApply={next => { store.edit(dlg.we, dlg.workout, ex => { Object.assign(ex, next) }); setDlg(null) }} />
      )}
      {dlg?.kind === 'formula' && snapEx(dlg.we)?.rows[dlg.index] && (
        <FormulaDialog ex={snapEx(dlg.we)!} index={dlg.index} settings={settings} onClose={() => setDlg(null)}
          onApply={(row: SetRow) => { store.edit(dlg.we, dlg.workout, ex => { ex.rows[dlg.index] = row }); setDlg(null) }} />
      )}
      {dlg?.kind === 'add' && (() => {
        const sg = suggestionsForDay(refs, weeks, dlg.workout)
        return (
          <AddExerciseDialog dayLabel={dlg.workout.day_name} initial={dlg.item} nextLifts={sg.next?.lifts ?? []} nextWhen={sg.next?.when ?? null}
            dbExercises={dbExercises} settings={settings} onClose={() => setDlg(null)} onAdd={ex => addExercise(dlg.workout, ex)} />
        )
      })()}
      {dlg?.kind === 'copy' && (() => {
        const src = dlg.source
        const sw = src.weeks[dlg.weekIdx]
        const label = `${src.name} / W${sw?.number ?? '–'}${dlg.mode === 'day' ? ` / D${dlg.dayIdx + 1} · ${sw?.days[dlg.dayIdx]?.dayName ?? ''}` : ''}`
        return (
          <CopyTargetDialog mode={dlg.mode} sourceLabel={label} blocks={blockList} current={src} athleteName={athlete.full_name}
            initialWeek={Math.min(dlg.weekIdx + 1, Math.max(0, src.weeks.length - 1))} initialDay={dlg.dayIdx}
            loadTarget={id => loadBlock(supabase, id, maxes)}
            onConfirm={t => runCopy(dlg.mode, src, dlg.weekIdx, dlg.dayIdx, t)}
            onClose={() => setDlg(null)} />
        )
      })()}
    </>
  )

  return { api, slots, rootRef, portal, e1rmBoxes, barButtons, overlay, flush: () => store.flush(), resetStore: () => store.reset() }
}

/** Omotač: prozori planera i dodaci dijeljenih komponenti dobivaju kontekst. */
export function WalterProvider({ walter, children }: { walter: ReturnType<typeof useWalter>; children: React.ReactNode }) {
  return (
    <PortalCtx.Provider value={walter.portal}>
      <WalterCtx.Provider value={walter.api}>
        <PlannerSlotsCtx.Provider value={walter.slots}>
          {children}
        </PlannerSlotsCtx.Provider>
      </WalterCtx.Provider>
    </PortalCtx.Provider>
  )
}
