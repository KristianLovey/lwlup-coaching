/**
 * Serije vježbi u klasičnom editoru, po Walterovom modelu (PExercise).
 *
 * Svaka vježba se učita kad se prvi put otvore SETOVI ili promijeni polje
 * SERIJE / PON. / KG / RPE, a promjene se spremaju same (kratka pauza, pa jedan
 * zahtjev na /api/admin/planer). Spremanja jedne vježbe idu redom, a šalje se
 * samo kad se zapis razlikuje od zadnjeg spremljenog.
 *
 * Započeta vježba (trening završen ili serija odrađena) ostaje klasičnom editoru.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { toast } from '@/components/ui/toast'
import type { Workout, WorkoutExercise } from '../../training/types'
import { dbName } from './catalog'
import { exerciseFromRow, writeOf, type PExercise, type Settings, type SaveUpsert } from './model'
import { parseNum } from './ui'
import type { PlanField } from '../../training/planner-slots'

export type PlannerSettingsWrite = { v: 1; e1rm: Settings['e1rm']; deload: number[] } | null

export type StoreDeps = {
  db: SupabaseClient
  blockId: () => string | null
  settings: () => Settings
  /** postavke bloka koje još nisu u bazi: idu uz prvo spremanje vježbe */
  pendingPlanner: () => PlannerSettingsWrite
  plannerSaved: (saved: boolean) => void
  post: (body: unknown) => Promise<{ data?: any; error?: string }>
  /** lokalno osvježi redak vježbe u editoru (bez mreže) */
  patchLocal: (weId: string, data: Partial<WorkoutExercise>) => void
  /** ponovno učitaj redak (nova vježba iz kataloga): vraća exercise_id */
  refreshRow: (weId: string) => Promise<string | null>
}

export type EntrySnap = { ex: PExercise | null; loading: boolean; error: string | null }

type Entry = {
  snap: EntrySnap
  savedSig: string | null
  load: Promise<PExercise | null> | null
  timer: ReturnType<typeof setTimeout> | null
  chain: Promise<void>
  we: WorkoutExercise
  workout: Workout
  /** blok u kojem je vježba uređena (spremanje ide tamo i nakon promjene bloka) */
  blockId: string | null
  listeners: Set<() => void>
}

const EMPTY: EntrySnap = { ex: null, loading: false, error: null }
const SAVE_DELAY = 450

/** Potpis zapisa vježbe: ista vrijednost = nema se što spremati. */
export const sigOf = (ex: PExercise, s: Settings, order: number) => JSON.stringify([ex.exerciseId, writeOf(ex, s, order)])

/** Novi red: ravne serije kopiraju zadnji, inače back-off s ponavljanjima zadnjeg. */
export function addRow(e: PExercise): void {
  const last = e.rows[e.rows.length - 1]
  if (e.method === 'flat') e.rows.push(last ? { ...last, f: null } : { kind: 'top', reps: 10, rpe: 8, kg: null, manual: false, f: null })
  else e.rows.push({ kind: 'backoff', reps: last?.reps ?? 5, rpe: null, kg: null, manual: false, f: null })
}

/**
 * Polje iz retka vježbe (SERIJE / PON. / KG / RPE) prevedeno na serije.
 * PON. i RPE mijenjaju prvi red i serije koje su imale istu vrijednost; KG je
 * ručna kilaža top seta (prazno = opet iz e1RM-a), kod ravnih serija svih istih.
 * Vraća false kad se vrijednost ne da prevesti (npr. "8-10" ponavljanja).
 */
export function applyCell(e: PExercise, field: PlanField, raw: string): boolean {
  const n = parseNum(raw)
  if (raw.trim() && n == null) return false
  const first = e.rows[0]
  switch (field) {
    case 'planned_sets': {
      const target = Math.max(1, Math.min(20, Math.round(n ?? 0)))
      if (!n) return false
      while (e.rows.length < target) addRow(e)
      e.rows.length = target
      if (e.method !== 'flat' && !e.rows.some(r => r.kind === 'top')) e.rows[0] = { ...e.rows[0], kind: 'top', rpe: e.rows[0].rpe ?? 8 }
      return true
    }
    case 'planned_reps': {
      const v = n != null && n >= 1 ? Math.round(n) : null
      const old = first?.reps ?? null
      e.rows.forEach((r, i) => { if (i === 0 || r.reps === old || r.reps == null) r.reps = v })
      return true
    }
    case 'target_rpe': {
      const v = n != null && n >= 1 && n <= 10 ? Math.round(n * 2) / 2 : null
      const old = first?.rpe ?? null
      e.rows.forEach((r, i) => { if (i === 0 || ((e.method === 'flat' || r.kind === 'top') && r.rpe === old)) r.rpe = v })
      return true
    }
    case 'planned_weight_kg': {
      const v = n != null && n > 0 ? n : null
      if (e.method === 'flat') {
        const old = first?.kg ?? null
        e.rows.forEach((r, i) => { if (i === 0 || (r.kg ?? null) === old) { r.kg = v; r.kgMax = null; r.manual = v != null } })
      } else if (first) {
        e.rows[0] = v == null ? { ...first, kg: null, kgMax: null, manual: false, f: null } : { ...first, kg: v, kgMax: null, manual: true }
      }
      return true
    }
  }
}

export class PlanStore {
  private entries = new Map<string, Entry>()
  constructor(private deps: StoreDeps) {}

  private entry(we: WorkoutExercise, workout: Workout): Entry {
    let e = this.entries.get(we.id)
    if (!e) {
      e = { snap: EMPTY, savedSig: null, load: null, timer: null, chain: Promise.resolve(), we, workout, blockId: null, listeners: new Set() }
      this.entries.set(we.id, e)
    } else {
      e.we = we
      e.workout = workout
    }
    return e
  }

  private set(e: Entry, patch: Partial<EntrySnap>) {
    e.snap = { ...e.snap, ...patch }
    e.listeners.forEach(fn => fn())
  }

  subscribe(weId: string, fn: () => void): () => void {
    let e = this.entries.get(weId)
    if (!e) {
      // pretplata prije prvog učitavanja: prazan zapis, popunjava ga ensure()
      e = { snap: EMPTY, savedSig: null, load: null, timer: null, chain: Promise.resolve(), we: { id: weId } as WorkoutExercise, workout: {} as Workout, blockId: null, listeners: new Set() }
      this.entries.set(weId, e)
    }
    e.listeners.add(fn)
    return () => { e!.listeners.delete(fn) }
  }

  /** Zadnji redak vježbe (npr. novi redoslijed nakon povlačenja), bez obavijesti. */
  touch(we: WorkoutExercise, workout: Workout): void {
    if (this.entries.has(we.id)) this.entry(we, workout)
  }

  snapshot(weId: string): EntrySnap {
    return this.entries.get(weId)?.snap ?? EMPTY
  }

  /** Vježba s serijama iz baze (jednom); null kad učitavanje ne uspije. */
  ensure(we: WorkoutExercise, workout: Workout): Promise<PExercise | null> {
    const e = this.entry(we, workout)
    if (e.snap.ex) return Promise.resolve(e.snap.ex)
    if (e.load) return e.load
    this.set(e, { loading: true, error: null })
    e.load = (async () => {
      const { data, error } = await this.deps.db.from('set_logs')
        .select('set_number, weight_kg, reps, rpe, completed, is_top_set')
        .eq('workout_exercise_id', we.id).order('set_number')
      return this.fill(e, error ? null : (data ?? []), error?.message ?? null)
    })()
    return e.load
  }

  /** Više vježbi jednim upitom (tjedni pregled); već učitane i one u učitavanju preskače. */
  ensureMany(items: { we: WorkoutExercise; workout: Workout }[]): void {
    const todo = items.map(({ we, workout }) => this.entry(we, workout)).filter(e => !e.snap.ex && !e.load)
    if (todo.length === 0) return
    const batch = (async () => {
      const { data, error } = await this.deps.db.from('set_logs')
        .select('workout_exercise_id, set_number, weight_kg, reps, rpe, completed, is_top_set')
        .in('workout_exercise_id', todo.map(e => e.we.id)).order('set_number')
      return { data: (data ?? []) as any[], error: error?.message ?? null }
    })()
    for (const e of todo) {
      this.set(e, { loading: true, error: null })
      e.load = batch.then(({ data, error }) => this.fill(e, error ? null : data.filter(l => l.workout_exercise_id === e.we.id), error))
    }
  }

  private fill(e: Entry, logs: any[] | null, error: string | null): PExercise | null {
    if (!logs) {
      e.load = null
      this.set(e, { loading: false, error: error ?? 'nepoznata greška' })
      return null
    }
    const ex = exerciseFromRow({ ...e.we, set_logs: logs }, !!e.workout.completed)
    e.savedSig = sigOf(ex, this.deps.settings(), e.we.exercise_order)
    this.set(e, { ex, loading: false, error: null })
    return ex
  }

  /** Nova vježba je već spremljena: zapamti je bez ponovnog učitavanja. */
  seed(we: WorkoutExercise, workout: Workout, ex: PExercise): void {
    const e = this.entry(we, workout)
    e.savedSig = sigOf(ex, this.deps.settings(), we.exercise_order)
    e.blockId = this.deps.blockId()
    this.set(e, { ex, loading: false, error: null })
  }

  /** Promjena serija: odmah na ekranu, spremanje nakon kratke pauze. false = vježba je započeta. */
  async edit(we: WorkoutExercise, workout: Workout, fn: (ex: PExercise) => void): Promise<boolean> {
    const cur = await this.ensure(we, workout)
    if (!cur || cur.locked) return false
    const e = this.entry(we, workout)
    e.blockId = this.deps.blockId()
    const next = structuredClone(e.snap.ex ?? cur)
    fn(next)
    this.set(e, { ex: next })
    this.deps.patchLocal(we.id, writeOf(next, this.deps.settings(), we.exercise_order).fields as Partial<WorkoutExercise>)
    if (e.timer) clearTimeout(e.timer)
    e.timer = setTimeout(() => { e.timer = null; this.save(we.id) }, SAVE_DELAY)
    return true
  }

  /** Polje retka vježbe. Vježbe bez zapisa planera i započete spremaju se klasično (false). */
  async cell(we: WorkoutExercise, workout: Workout, field: PlanField, raw: string, planned: boolean): Promise<boolean> {
    if (!planned) return false
    const cur = await this.ensure(we, workout)
    if (!cur || cur.locked) return false
    const probe = structuredClone(cur)
    if (!applyCell(probe, field, raw)) return false
    return this.edit(we, workout, ex => { applyCell(ex, field, raw) })
  }

  private save(weId: string): Promise<void> {
    const e = this.entries.get(weId)
    if (!e) return Promise.resolve()
    e.chain = e.chain.then(async () => {
      const ex = e.snap.ex
      const blockId = e.blockId ?? this.deps.blockId()
      if (!ex || ex.locked || !blockId) return
      const settings = this.deps.settings()
      const write = writeOf(ex, settings, e.we.exercise_order)
      const sig = sigOf(ex, settings, e.we.exercise_order)
      if (sig === e.savedSig) return
      const upsert: SaveUpsert = {
        uid: ex.uid, weId: ex.weId, workoutId: e.workout.id, exerciseId: ex.exerciseId,
        create: ex.exerciseId ? null : { name: dbName(ex.item), category: ex.item.category },
        ...write,
      }
      const planner = this.deps.pendingPlanner()
      const res = await this.deps.post({ action: 'save', blockId, name: null, planner, weeks: [], upserts: [upsert], deletes: [] })
      if (res?.error) {
        toast.error(`Serije nisu spremljene: ${res.error}`)
        this.set(e, { error: res.error })
        return
      }
      if (planner) this.deps.plannerSaved(res.data?.plannerSaved !== false)
      if (res.data?.skipped?.length) {
        // u međuvremenu je lifter započeo vježbu: dalje je klasični editor
        toast.info('Vježba je u međuvremenu započeta. Serije se ne mijenjaju.')
        if (e.snap.ex) this.set(e, { ex: { ...e.snap.ex, locked: true } })
        return
      }
      e.savedSig = sig
      if (ex.weId && ex.exerciseId !== e.we.exercise_id) {
        // druga vježba (ili upravo dodana u bazu vježbi): osvježi naziv u editoru
        const id = await this.deps.refreshRow(ex.weId)
        if (id && !ex.exerciseId && e.snap.ex) {
          const fixed = { ...e.snap.ex, exerciseId: id }
          e.savedSig = sigOf(fixed, settings, e.we.exercise_order)
          this.set(e, { ex: fixed })
        }
      }
      if (e.snap.error) this.set(e, { error: null })
    }).catch(err => { toast.error(`Serije nisu spremljene: ${err?.message ?? err}`) })
    return e.chain
  }

  hasPending(): boolean {
    for (const e of this.entries.values()) if (e.timer) return true
    return false
  }

  /** Spremi sve što čeka (prije kopiranja, promjene e1RM-a ili bloka). */
  async flush(): Promise<void> {
    const waits: Promise<void>[] = []
    for (const [id, e] of this.entries) {
      if (e.timer) { clearTimeout(e.timer); e.timer = null; waits.push(this.save(id)) }
      else waits.push(e.chain)
    }
    await Promise.all(waits)
  }

  forget(weId: string): void {
    const e = this.entries.get(weId)
    if (e?.timer) clearTimeout(e.timer)
    this.entries.delete(weId)
  }

  /** Nakon promjena izvan editora (kopija, e1RM): sve se učitava iznova. */
  reset(): void {
    for (const e of this.entries.values()) {
      if (e.timer) clearTimeout(e.timer)
      e.savedSig = null
      e.load = null
      this.set(e, EMPTY)
    }
  }
}
