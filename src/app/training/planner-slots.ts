'use client'
// Dodaci trenerovog editora (Walterov planer) u dijeljenim komponentama treninga.
// Admin ih daje kroz kontekst (src/app/admin/planer/walter.tsx); lifterov prikaz
// ga nema, pa WeekPanel / WorkoutCard / ExerciseRow tamo ostaju kakvi jesu.
import { createContext, useContext, type ReactNode } from 'react'
import type { Week, Workout, WorkoutExercise } from './types'

export type PlanField = 'planned_sets' | 'planned_reps' | 'planned_weight_kg' | 'target_rpe'

export type PlannerSlots = {
  /** oznaka tjedna umjesto "Tjedan" (npr. Deload) */
  weekTag: (week: Week) => string | null
  /** izbornik tjedna: ispis, kopija u drugi blok, pomoćne */
  weekMenu: (week: Week) => ReactNode
  /** vrh otvorenog tjedna: tjedni volumen */
  weekBody: (week: Week) => ReactNode
  /** "Dodaj vježbu" otvara katalog */
  addExercise: (workout: Workout) => void
  /** ispod "Dodaj vježbu": prijedlozi pomoćnih */
  dayBody: (workout: Workout) => ReactNode
  /** kopija dana u drugi blok (zamjena odabranog dana) */
  copyDayToBlock: (workout: Workout) => void
  /** ispod naziva vježbe: metoda, K, zamor, mogući utjecaj */
  exerciseMeta: (we: WorkoutExercise, workout: Workout) => ReactNode
  /** postavke vježbe (metoda, K, zamor) */
  exerciseTools: (we: WorkoutExercise, workout: Workout) => ReactNode
  /** polja SERIJE / PON. / KG / RPE: true = planer je spremio, false = klasično spremanje */
  planCell: (we: WorkoutExercise, workout: Workout, field: PlanField, raw: string) => Promise<boolean>
  /** serije vježbe; fallback su klasične serije (započeta vježba) */
  sets: (we: WorkoutExercise, workout: Workout, fallback: ReactNode) => ReactNode
}

export const PlannerSlotsCtx = createContext<PlannerSlots | null>(null)
export const usePlannerSlots = () => useContext(PlannerSlotsCtx)
