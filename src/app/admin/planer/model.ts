/**
 * Podaci Walterovog planera: blok iz baze → nacrt u memoriji → zapis za spremanje.
 *
 * Nacrt (PBlock) drži tjedne, dane i vježbe sa serijama u obliku koji planer
 * računa (SetRow). Kilaže se ne pamte, nego računaju iz e1RM-a bloka i formula,
 * pa promjena e1RM-a ili K-a odmah mijenja sve automatske serije.
 *
 * Spremanje šalje samo promijenjene vježbe (potpis zapisa iz učitavanja) na
 * /api/admin/planer, koji ponovno provjerava je li trening započet.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  K_DEFAULT, FIXED_DROP, resolveSets, encodeRows, decodeRow, weeklyVolume,
  type ExerciseMethod, type ExerciseCalc, type SetRow, type ResolvedSet, type Lift, type Formula, type StoredLog,
} from '@/lib/block-programming'
import {
  describeExercise, catalogItem, volumeGroup, nextTraining, possibleImpact, nextSbdWithin3, accSuggestions, whenLabel,
  type CatalogItem, type GroupId, type Level, type PlanDayRef,
} from './catalog'

export const TEMPLATE_MARK = '__template__'

export type Priority = 'glavni' | 'sekundarni' | 'tercijarni' | 'cetvrti' | 'pomocna'
export const PRIORITIES: { id: Priority; label: string }[] = [
  { id: 'glavni', label: 'Glavni' },
  { id: 'sekundarni', label: 'Sekundarni' },
  { id: 'tercijarni', label: 'Tercijarni' },
  { id: 'cetvrti', label: 'Četvrti' },
  { id: 'pomocna', label: 'Pomoćna' },
]
export const priorityLabel = (p: Priority) => PRIORITIES.find(x => x.id === p)?.label ?? p

export const METHOD_LABEL: Record<ExerciseMethod, string> = {
  fatigue: 'Prema zamoru',
  fixed: 'Fiksni pad',
  flat: 'Ravne serije',
}
export const METHOD_LONG: Record<ExerciseMethod, string> = {
  fatigue: 'Top set + back-off prema zamoru',
  fixed: 'Top set + fiksni pad od top seta',
  flat: 'Ravne serije · ručni unos',
}
export const LEVEL_LABEL: Record<Level, string> = { 1: 'nizak', 2: 'umjeren', 3: 'visok' }

export type PExercise = {
  uid: string
  /** workout_exercises.id; null dok nije spremljena */
  weId: string | null
  /** exercises.id; null kad vježbe iz kataloga još nema u bazi */
  exerciseId: string | null
  item: CatalogItem
  priority: Priority
  method: ExerciseMethod
  k: number
  drop: number
  level: Level
  levelManual: boolean
  rows: SetRow[]
  /** trening je započet: samo za čitanje */
  locked: boolean
  /** potpis zapisa pri učitavanju (za spremanje samo promjena) */
  sig: string | null
}

export type PDay = { workoutId: string; dayName: string; date: string; locked: boolean; exercises: PExercise[] }
export type PWeek = { weekId: string; number: number; notes: string; savedNotes: string; days: PDay[] }
export type Settings = { e1rm: Record<Lift, number | null>; deload: number[] }
export type PBlock = {
  id: string
  athleteId: string
  name: string
  savedName: string
  status: string
  settings: Settings
  savedSettings: string
  /** blok već ima spremljene postavke planera (inače e1RM dolazi iz 1RM-ova liftera) */
  storedSettings: boolean
  /** postoji li stupac blocks.planner u bazi */
  plannerColumn: boolean
  weeks: PWeek[]
  /** workout_exercises koje treba obrisati */
  removed: string[]
}

export type BlockListItem = { id: string; name: string; status: string; start_date: string | null }

// ── pomoćno ───────────────────────────────────────────────────────

let seq = 0
export const uid = (): string => {
  seq += 1
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `pl-${Date.now()}-${seq}`
}

const num = (v: unknown): number | null => {
  if (v == null || v === '') return null
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export const liftOf = (ex: PExercise): Lift | null => {
  const g = ex.item.group
  return g === 'SQ' || g === 'BP' || g === 'DL' ? g : null
}

/** e1RM vježbe: e1RM bloka za lift × postotak varijacije. */
export function exerciseE1rm(ex: PExercise, s: Settings): number | null {
  const lift = liftOf(ex)
  if (!lift || ex.item.pct == null) return null
  const base = s.e1rm[lift]
  return base ? Math.round(base * ex.item.pct / 100 * 10) / 10 : null
}

export const calcOf = (ex: PExercise, s: Settings): ExerciseCalc => ({ e1rm: exerciseE1rm(ex, s), method: ex.method, k: ex.k, drop: ex.drop })
export const resolveExercise = (ex: PExercise, s: Settings): ResolvedSet[] => resolveSets(ex.rows, calcOf(ex, s))

export const isDeload = (b: PBlock, weekNumber: number) => b.settings.deload.includes(weekNumber)
export const daySets = (d: PDay) => d.exercises.reduce((n, e) => n + e.rows.length, 0)
export const weekSets = (w: PWeek) => w.days.reduce((n, d) => n + daySets(d), 0)

export function weekVolume(w: PWeek) {
  return weeklyVolume(w.days.map(d => d.exercises.map(e => ({ group: volumeGroup(e.item.group), sets: e.rows.length }))))
}

/** ACC serije tjedna po mišićnoj skupini. */
export function accByGroup(w: PWeek): Partial<Record<GroupId, number>> {
  const out: Partial<Record<GroupId, number>> = {}
  for (const d of w.days) for (const e of d.exercises) {
    if (volumeGroup(e.item.group) !== 'ACC') continue
    out[e.item.group] = (out[e.item.group] ?? 0) + e.rows.length
  }
  return out
}

// ── idući trening, utjecaj i prijedlozi ───────────────────────────

const dayRef = (d: PDay): PlanDayRef => ({ date: d.date, dayName: d.dayName, exercises: d.exercises.map(e => ({ group: e.item.group, name: e.item.name })) })
export const allDayRefs = (b: PBlock): PlanDayRef[] => b.weeks.flatMap(w => w.days.map(dayRef))

export function impactOf(b: PBlock, day: PDay, ex: PExercise): { when: string; text: string; hit: boolean } {
  const next = nextTraining(allDayRefs(b), day.date)
  if (!next) return { when: '', text: 'Nema idućeg treninga', hit: false }
  const hit = possibleImpact(ex.item.affects, next)
  return { when: whenLabel(next), text: hit ?? 'Bez očekivanog preklapanja', hit: !!hit }
}

export function suggestionsFor(b: PBlock, week: PWeek, day: PDay) {
  const next = nextSbdWithin3(allDayRefs(b), day.date)
  const res = accSuggestions({
    dayGroups: day.exercises.map(e => e.item.group),
    nextGroups: next ? next.day.exercises.map(e => e.group) : [],
    weekAccSets: accByGroup(week),
    nextLifts: next ? next.lifts : [],
  })
  return { ...res, next: next ? { when: next.gap === 1 ? 'Sutra' : next.day.dayName, lifts: next.lifts } : null }
}

// ── učitavanje ────────────────────────────────────────────────────

const EX_SELECT = 'id, exercise_id, exercise_order, planned_sets, planned_reps, planned_weight_kg, planned_rpe, target_rpe, set_plan, completed, '
  + 'exercise:exercises(id, name, category), set_logs(set_number, weight_kg, reps, rpe, completed, is_top_set)'
const blockSelect = (planner: boolean) =>
  `id, name, athlete_id, status, ${planner ? 'planner, ' : ''}weeks(id, week_number, notes, workouts(id, day_name, workout_date, completed, workout_exercises(${EX_SELECT})))`

export async function loadBlockList(db: SupabaseClient, athleteId: string): Promise<BlockListItem[]> {
  const { data, error } = await db.from('blocks').select('id, name, status, start_date, goal').eq('athlete_id', athleteId).order('start_date', { ascending: true })
  if (error) throw new Error(error.message)
  return (data ?? []).filter((b: any) => b.goal !== TEMPLATE_MARK).map((b: any) => ({ id: b.id, name: b.name, status: b.status, start_date: b.start_date }))
}

export async function loadLifterMaxes(db: SupabaseClient, athleteId: string): Promise<Record<Lift, number | null>> {
  const { data } = await db.from('lifters').select('current_squat_1rm, current_bench_1rm, current_deadlift_1rm').eq('id', athleteId).maybeSingle()
  return { SQ: num(data?.current_squat_1rm), BP: num(data?.current_bench_1rm), DL: num(data?.current_deadlift_1rm) }
}

type StoredMeta = { v: 1; key?: string; priority?: Priority; method?: ExerciseMethod; k?: number; drop?: number; level?: Level | null }

function defaultPriority(item: CatalogItem): Priority {
  if (item.pct === 100) return 'glavni'
  return item.group === 'SQ' || item.group === 'BP' || item.group === 'DL' ? 'sekundarni' : 'pomocna'
}
export const defaultK = (item: CatalogItem) => {
  const g = volumeGroup(item.group)
  return K_DEFAULT[g]
}

function exerciseFrom(row: any, workoutDone: boolean): PExercise {
  const ex = row.exercise ?? { id: row.exercise_id, name: 'Vježba', category: '' }
  const plan = row.set_plan ?? {}
  const meta: StoredMeta | null = plan.planner?.v === 1 ? plan.planner : null
  const item = (meta?.key ? catalogItem(meta.key) : null) ?? describeExercise(ex)
  const logs: StoredLog[] = []
  for (const l of (row.set_logs ?? []) as any[]) logs[Number(l.set_number) - 1] = l
  const n = Math.max(Number(row.planned_sets) || 0, logs.length)
  const storedRows: any[] = Array.isArray(plan.rows) ? plan.rows : []
  const legacyHasTop = logs.some(l => l?.is_top_set)
  const rows: SetRow[] = []
  for (let i = 0; i < n; i++) {
    const log = logs[i] ?? { weight_kg: row.planned_weight_kg, reps: row.planned_reps, rpe: i === 0 ? (row.target_rpe ?? row.planned_rpe) : row.planned_rpe, is_top_set: false }
    rows.push(decodeRow(meta ? storedRows[i] : null, log, legacyHasTop))
  }
  const hasBackoff = rows.some(r => r.kind === 'backoff')
  const method: ExerciseMethod = meta?.method ?? (hasBackoff ? 'fatigue' : 'flat')
  const started = workoutDone || !!row.completed || ((row.set_logs ?? []) as any[]).some(l => l.completed)
  return {
    uid: uid(),
    weId: row.id,
    exerciseId: row.exercise_id,
    item,
    priority: meta?.priority ?? defaultPriority(item),
    method,
    k: meta?.k ?? defaultK(item),
    drop: meta?.drop ?? FIXED_DROP,
    level: (meta?.level ?? item.level) as Level,
    levelManual: meta?.level != null,
    rows,
    locked: started,
    sig: null,
  }
}

export async function loadBlock(db: SupabaseClient, blockId: string, fallbackMaxes: () => Promise<Record<Lift, number | null>>): Promise<PBlock> {
  let plannerColumn = true
  let res = await db.from('blocks').select(blockSelect(true)).eq('id', blockId).single()
  if (res.error && /planner/.test(res.error.message)) {
    plannerColumn = false
    res = await db.from('blocks').select(blockSelect(false)).eq('id', blockId).single()
  }
  if (res.error || !res.data) throw new Error(res.error?.message ?? 'Blok nije pronađen')
  const b: any = res.data
  const stored = plannerColumn && b.planner?.v === 1 ? b.planner : null
  const e1rm = stored?.e1rm ? { SQ: num(stored.e1rm.SQ), BP: num(stored.e1rm.BP), DL: num(stored.e1rm.DL) } : await fallbackMaxes()
  const settings: Settings = { e1rm, deload: Array.isArray(stored?.deload) ? stored.deload.filter((n: unknown) => typeof n === 'number') : [] }

  const weeks: PWeek[] = ((b.weeks ?? []) as any[])
    .sort((a, z) => a.week_number - z.week_number)
    .map(w => ({
      weekId: w.id,
      number: w.week_number,
      notes: w.notes ?? '',
      savedNotes: w.notes ?? '',
      days: ((w.workouts ?? []) as any[])
        .sort((a, z) => String(a.workout_date).localeCompare(String(z.workout_date)))
        .map(wo => {
          const exercises = ((wo.workout_exercises ?? []) as any[])
            .sort((a, z) => (a.exercise_order ?? 0) - (z.exercise_order ?? 0))
            .map(r => exerciseFrom(r, !!wo.completed))
          return { workoutId: wo.id, dayName: wo.day_name ?? '', date: String(wo.workout_date ?? '').slice(0, 10), locked: !!wo.completed, exercises }
        }),
    }))

  const block: PBlock = {
    id: b.id, athleteId: b.athlete_id, name: b.name ?? '', savedName: b.name ?? '', status: b.status ?? 'planned',
    settings, savedSettings: JSON.stringify(settings), storedSettings: !!stored, plannerColumn, weeks, removed: [],
  }
  // potpisi nakon učitavanja: spremaju se samo vježbe koje se od tada promijene
  for (const w of block.weeks) for (const d of w.days) d.exercises.forEach((e, i) => { e.sig = JSON.stringify(writeOf(e, settings, i + 1)) })
  return block
}

// ── zapis ─────────────────────────────────────────────────────────

export type ExerciseWrite = {
  fields: {
    exercise_order: number
    planned_sets: number
    planned_reps: string | null
    planned_weight_kg: number | null
    planned_rpe: number | null
    target_rpe: number | null
    set_plan: { rows: ReturnType<typeof encodeRows>; planner: StoredMeta }
  }
  logs: { set_number: number; weight_kg: number | null; reps: string | null; rpe: number | null; is_top_set: boolean }[]
}

export function writeOf(ex: PExercise, s: Settings, order: number): ExerciseWrite {
  const resolved = resolveExercise(ex, s)
  const first = ex.rows[0]
  const meta: StoredMeta = { v: 1, key: ex.item.key.startsWith('db:') ? undefined : ex.item.key, priority: ex.priority, method: ex.method, k: ex.k, drop: ex.drop, level: ex.levelManual ? ex.level : null }
  return {
    fields: {
      exercise_order: order,
      planned_sets: ex.rows.length,
      planned_reps: first?.reps != null ? String(first.reps) : null,
      planned_weight_kg: resolved[0]?.kg ?? null,
      planned_rpe: first?.rpe ?? null,
      target_rpe: first?.rpe ?? null,
      set_plan: { rows: encodeRows(ex.rows, resolved), planner: meta },
    },
    logs: ex.rows.map((r, i) => ({
      set_number: i + 1,
      weight_kg: resolved[i]?.kg ?? null,
      reps: r.reps != null ? String(r.reps) : null,
      rpe: r.rpe ?? null,
      is_top_set: ex.method !== 'flat' && r.kind === 'top',
    })),
  }
}

export type SaveUpsert = {
  uid: string
  weId: string | null
  workoutId: string
  exerciseId: string | null
  create: { name: string; category: string } | null
} & ExerciseWrite

export type SavePayload = {
  blockId: string
  name: string | null
  planner: { v: 1; e1rm: Record<Lift, number | null>; deload: number[] } | null
  weeks: { id: string; notes: string }[]
  upserts: SaveUpsert[]
  deletes: string[]
}

export function savePayload(b: PBlock): SavePayload {
  const upserts: SaveUpsert[] = []
  for (const w of b.weeks) for (const d of w.days) d.exercises.forEach((e, i) => {
    if (e.locked) return
    const write = writeOf(e, b.settings, i + 1)
    if (e.weId && e.sig === JSON.stringify(write)) return
    upserts.push({
      uid: e.uid, weId: e.weId, workoutId: d.workoutId, exerciseId: e.exerciseId,
      create: e.exerciseId ? null : { name: e.item.db ?? e.item.name, category: e.item.category },
      ...write,
    })
  })
  // postavke idu kad se promijene, a i uz prvo spremanje vježbi: automatske kilaže
  // tada ostaju vezane uz e1RM s kojim su izračunate, ne uz kasnije 1RM-ove liftera
  const settingsChanged = JSON.stringify(b.settings) !== b.savedSettings || (!b.storedSettings && upserts.length > 0)
  return {
    blockId: b.id,
    name: b.name.trim() && b.name !== b.savedName ? b.name.trim() : null,
    planner: b.plannerColumn && settingsChanged ? { v: 1, ...b.settings } : null,
    weeks: b.weeks.filter(w => w.notes !== w.savedNotes).map(w => ({ id: w.weekId, notes: w.notes })),
    upserts,
    deletes: b.removed,
  }
}

export const hasChanges = (p: SavePayload) => !!(p.name || p.planner || p.weeks.length || p.upserts.length || p.deletes.length)

/** Ima li nespremljenih promjena. Bez stupca planner postavke bloka vrijede samo do osvježavanja. */
export const isDirty = (b: PBlock): boolean => hasChanges(savePayload(b))

// ── nove vježbe i kopije ──────────────────────────────────────────

export type NewExerciseForm = {
  item: CatalogItem
  exerciseId: string | null
  priority: Priority
  method: ExerciseMethod
  sets: number
  reps: number | null
  rpe: number | null
  kg: number | null
  boReps: number | null
  k: number
  drop: number
  level: Level | null
}

export function rowsFromForm(f: NewExerciseForm): SetRow[] {
  const n = Math.max(1, Math.min(12, Math.round(f.sets) || 1))
  if (f.method === 'flat') {
    return Array.from({ length: n }, () => ({ kind: 'top' as const, reps: f.reps, rpe: f.rpe, kg: f.kg && f.kg > 0 ? f.kg : null, manual: true, f: null }))
  }
  const top: SetRow = { kind: 'top', reps: f.reps, rpe: f.rpe, kg: f.kg && f.kg > 0 ? f.kg : null, manual: !!(f.kg && f.kg > 0), f: null }
  return [top, ...Array.from({ length: n - 1 }, () => ({ kind: 'backoff' as const, reps: f.boReps ?? f.reps, rpe: null, kg: null, manual: false, f: null }))]
}

export function exerciseFromForm(f: NewExerciseForm): PExercise {
  return {
    uid: uid(), weId: null, exerciseId: f.exerciseId, item: f.item, priority: f.priority, method: f.method,
    k: f.k, drop: f.drop, level: f.level ?? f.item.level, levelManual: f.level != null,
    rows: rowsFromForm(f), locked: false, sig: null,
  }
}

/** Kopija vježbe za drugi dan ili blok: nova, nespremljena, nezaključana. */
export const cloneExercise = (e: PExercise): PExercise => ({
  ...e, uid: uid(), weId: null, locked: false, sig: null,
  rows: e.rows.map(r => ({ ...r, f: r.f ? ({ ...r.f } as Formula) : null })),
})

/** Zamjena vježbi dana: stare (nezaključane) idu u brisanje. */
export function replaceDay(b: PBlock, day: PDay, source: PExercise[]): void {
  for (const e of day.exercises) if (e.weId) b.removed.push(e.weId)
  day.exercises = source.map(cloneExercise)
}

export const dayLocked = (d: PDay) => d.locked || d.exercises.some(e => e.locked)
