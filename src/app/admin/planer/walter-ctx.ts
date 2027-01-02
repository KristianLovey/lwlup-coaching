'use client'
// Kontekst Walterovog planera unutar klasičnog editora (AthletePanel).
import { createContext, useContext } from 'react'
import type { Week, Workout, WorkoutExercise } from '../../training/types'
import type { CatalogItem, PlanDayRef } from './catalog'
import type { Settings } from './model'
import type { PlanStore } from './plan-store'
import type { FocusBus } from './focus'

export type WalterApi = {
  store: PlanStore
  /** skok iz tjednog pregleda na dan / vježbu */
  focus: FocusBus
  settings: Settings
  weeks: Week[]
  /** dani bloka za idući trening, utjecaj i prijedloge */
  refs: PlanDayRef[]
  isDeload: (weekNumber: number) => boolean
  /** postavke bloka: e1RM, postotci varijacija, deload */
  openSettings: () => void
  openFatigue: () => void
  /** kartica vježbe: mišići, zamor, K, mogući utjecaj */
  openInfo: (we: WorkoutExercise, workout: Workout) => void
  openFormula: (we: WorkoutExercise, workout: Workout, index: number) => void
  openExerciseSettings: (we: WorkoutExercise, workout: Workout) => void
  openAdd: (workout: Workout, item: CatalogItem | null) => void
  /** uklanjanje vježbe uz potvrdu */
  removeExercise: (we: WorkoutExercise, workout: Workout) => void
  openAcc: (week: Week) => void
  copyDayToBlock: (workout: Workout) => void
  copyWeekToBlock: (week: Week) => void
  printWeek: (week: Week) => void
}

export const WalterCtx = createContext<WalterApi | null>(null)

export function useWalterCtx(): WalterApi {
  const v = useContext(WalterCtx)
  if (!v) throw new Error('WalterCtx nedostaje')
  return v
}
