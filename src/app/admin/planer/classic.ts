/**
 * Walterov planer nad podacima klasičnog editora (blok → tjedni → dani → vježbe,
 * kako ih učitava AthletePanel). Bez Reacta: katalog, volumen, idući trening,
 * mogući utjecaj i ACC prijedlozi računaju se iz istih redaka koje editor prikazuje.
 */
import { weeklyVolume, type ExerciseMethod, type Lift, type WeekVolume } from '@/lib/block-programming'
import type { Week, Workout, WorkoutExercise } from '../../training/types'
import {
  ACC_GROUPS, CATALOG, catalogItem, describeExercise, volumeGroup, possibleImpact, nextSbdWithin3, accSuggestions, whenLabel,
  type CatalogItem, type GroupId, type PlanDayRef, type AccSuggestion,
} from './catalog'
import type { StoredMeta } from './model'

/** Planerov zapis vježbe (set_plan.planner) ili null za vježbe prije planera. */
export function metaOf(we: WorkoutExercise): StoredMeta | null {
  const p = (we.set_plan as { planner?: StoredMeta } | null | undefined)?.planner
  return p?.v === 1 ? p : null
}

/** Stavka kataloga za vježbu: zapamćeni ključ, inače po nazivu i kategoriji iz baze. */
export function itemOfWe(we: WorkoutExercise): CatalogItem {
  const meta = metaOf(we)
  return (meta?.key ? catalogItem(meta.key) : null)
    ?? describeExercise({ id: we.exercise_id, name: we.exercise?.name ?? 'Vježba', category: we.exercise?.category ?? '' })
}

/** Metoda iz zapisa planera; null kad je vježba iz klasičnog editora. */
export const methodOfWe = (we: WorkoutExercise): ExerciseMethod | null => metaOf(we)?.method ?? null

const byDate = (a: Workout, b: Workout) => String(a.workout_date).localeCompare(String(b.workout_date))
const byOrder = (a: WorkoutExercise, b: WorkoutExercise) => (a.exercise_order ?? 0) - (b.exercise_order ?? 0)

export const sortedDays = (w: Week): Workout[] => [...(w.workouts ?? [])].sort(byDate)
export const sortedExercises = (wo: Workout): WorkoutExercise[] => [...(wo.workout_exercises ?? [])].sort(byOrder)

const dayRef = (wo: Workout): PlanDayRef => ({
  date: String(wo.workout_date ?? '').slice(0, 10),
  dayName: wo.day_name ?? '',
  exercises: sortedExercises(wo).map(e => { const it = itemOfWe(e); return { group: it.group, name: it.name } }),
})
export const dayRefs = (weeks: Week[]): PlanDayRef[] => weeks.flatMap(w => (w.workouts ?? []).map(dayRef))

/** Varijacije SBD-a u bloku, redom iz kataloga; uz njih i one s vlastitim postotkom (own) kojih više nema u bloku. */
export function variationsOf(weeks: Week[], own: Record<string, number>): CatalogItem[] {
  const keys = new Set(Object.keys(own))
  for (const w of weeks) for (const d of w.workouts ?? []) for (const e of d.workout_exercises ?? []) keys.add(itemOfWe(e).key)
  return CATALOG.filter(i => keys.has(i.key) && i.pct != null && i.pct !== 100)
}

const setsOf = (we: WorkoutExercise) => Math.max(0, Number(we.planned_sets) || 0)

export function weekVolumeOf(week: Week): WeekVolume {
  return weeklyVolume(sortedDays(week).map(d => sortedExercises(d).map(e => ({ group: volumeGroup(itemOfWe(e).group), sets: setsOf(e) }))))
}

/** ACC serije tjedna po mišićnoj skupini, s nazivima vježbi. */
export function accOf(week: Week): { byGroup: Partial<Record<GroupId, number>>; names: Partial<Record<GroupId, string[]>> } {
  const byGroup: Partial<Record<GroupId, number>> = {}
  const names: Partial<Record<GroupId, string[]>> = {}
  for (const d of week.workouts ?? []) for (const e of d.workout_exercises ?? []) {
    const it = itemOfWe(e)
    if (volumeGroup(it.group) !== 'ACC') continue
    byGroup[it.group] = (byGroup[it.group] ?? 0) + setsOf(e)
    if (!(names[it.group] ?? []).includes(it.name)) names[it.group] = [...(names[it.group] ?? []), it.name]
  }
  return { byGroup, names }
}

/** ACC serije po danima tjedna (D1…Dn) i mišićnoj skupini; sve ACC skupine, i one bez serija. */
export function accByDay(week: Week): { days: { label: string; name: string }[]; rows: { group: GroupId; perDay: number[]; total: number; names: string[] }[] } {
  const days = sortedDays(week)
  const rows = [...ACC_GROUPS, 'ostalo' as const].map(group => ({ group, perDay: days.map(() => 0), total: 0, names: [] as string[] }))
  const byGroup = new Map(rows.map(r => [r.group, r]))
  days.forEach((d, di) => {
    for (const e of sortedExercises(d)) {
      const it = itemOfWe(e)
      if (volumeGroup(it.group) !== 'ACC') continue
      const r = byGroup.get(it.group)
      if (!r) continue
      r.perDay[di] += setsOf(e)
      r.total += setsOf(e)
      if (!r.names.includes(it.name)) r.names.push(it.name)
    }
  })
  // „Ostalo” (vježbe bez skupine) samo kad ima serija: broji se u tjedni ACC zbroj
  return { days: days.map((d, i) => ({ label: `D${i + 1}`, name: d.day_name ?? '' })), rows: rows.filter(r => r.group !== 'ostalo' || r.total > 0) }
}

/**
 * Mogući utjecaj vježbe na prvi SBD trening u iduća tri dana (refs = dayRefs bloka).
 * when: "sutra" ili naziv tog dana; text: prva vježba tog dana na koju vježba utječe.
 */
export function impactOfWe(refs: PlanDayRef[], workout: Workout, we: WorkoutExercise): { when: string; text: string; hit: boolean } {
  const next = nextSbdWithin3(refs, String(workout.workout_date ?? '').slice(0, 10))
  if (!next) return { when: '', text: 'nema SBD treninga u iduća 3 dana', hit: false }
  const hit = possibleImpact(itemOfWe(we).affects, next)
  return { when: whenLabel(next), text: hit ?? 'bez očekivanog preklapanja', hit: !!hit }
}

export type DaySuggestions = {
  picks: AccSuggestion[]
  rest: AccSuggestion[]
  /** prvi SBD trening u iduća tri dana */
  next: { when: string; lifts: Lift[] } | null
}

export function suggestionsForDay(refs: PlanDayRef[], weeks: Week[], workout: Workout): DaySuggestions {
  const week = weeks.find(w => (w.workouts ?? []).some(d => d.id === workout.id))
  const next = nextSbdWithin3(refs, String(workout.workout_date ?? '').slice(0, 10))
  const res = accSuggestions({
    dayGroups: (workout.workout_exercises ?? []).map(e => itemOfWe(e).group),
    nextGroups: next ? next.day.exercises.map(e => e.group) : [],
    weekAccSets: week ? accOf(week).byGroup : {},
    nextLifts: next ? next.lifts : [],
  })
  return { ...res, next: next ? { when: next.gap === 1 ? 'Sutra' : next.day.dayName, lifts: next.lifts } : null }
}
