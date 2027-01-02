'use client'
// Dodaci trenerovog editora (Walterov planer) u dijeljenim komponentama treninga.
// Admin ih daje kroz kontekst (src/app/admin/planer/walter.tsx); lifterov prikaz
// ga nema, pa WeekPanel / WorkoutCard / ExerciseRow tamo ostaju kakvi jesu.
import { createContext, useContext, type ReactElement, type ReactNode } from 'react'
import type { ActionItem } from '@/components/ui/action-menu'
import type { Week, Workout, WorkoutExercise } from './types'

export type PlanField = 'planned_sets' | 'planned_reps' | 'planned_weight_kg' | 'target_rpe'

export type AnchorKind = 'week' | 'day' | 'ex'
export type AnchorCtl = { open: () => void; close?: () => void; el: () => HTMLElement | null }

export type PlannerSlots = {
  /** oznaka tjedna umjesto "Tjedan" (npr. Deload) */
  weekTag: (week: Week) => string | null
  /** izbornik radnji (•••); kroz utor, da lifterov paket ne nosi trenerov izbornik */
  menu: (title: string, items: ActionItem[], trigger: ReactElement) => ReactNode
  /** izbornik tjedna; komentar, kopiranje i brisanje unutar bloka dolaze iz klasičnog editora */
  weekMenu: (week: Week, acts: { note: () => void; copy: () => void; remove: () => void }) => ReactNode
  /** sadržaj otvorenog tjedna: kartice tjedana, tjedni volumen i tjedni pregled; days su klasični dani */
  weekContent: (week: Week, days: ReactNode) => ReactNode
  /** skok iz tjednog pregleda: otvori/zatvori tjedan, dan ili serije vježbe i pomakni ekran do njih */
  anchor: (kind: AnchorKind, id: string, ctl: AnchorCtl) => ReactNode
  /** "Dodaj vježbu" otvara katalog */
  addExercise: (workout: Workout) => void
  /** ispod "Dodaj vježbu": prijedlozi pomoćnih */
  dayBody: (workout: Workout) => ReactNode
  /** kopija dana u drugi blok (zamjena odabranog dana) */
  copyDayToBlock: (workout: Workout) => void
  /** ispod naziva vježbe: metoda, K, zamor, mogući utjecaj */
  exerciseMeta: (we: WorkoutExercise, workout: Workout) => ReactNode
  /** formula vježbe: metoda, K i zamor (prozor) */
  exerciseSettings: (we: WorkoutExercise, workout: Workout) => void
  /** uklanjanje vježbe s potvrdom (broj serija koje nestaju) */
  removeExercise: (we: WorkoutExercise, workout: Workout) => void
  /** polja SERIJE / PON. / KG / RPE: true = planer je spremio, false = klasično spremanje */
  planCell: (we: WorkoutExercise, workout: Workout, field: PlanField, raw: string) => Promise<boolean>
  /** serije vježbe; fallback su klasične serije (započeta vježba) */
  sets: (we: WorkoutExercise, workout: Workout, fallback: ReactNode) => ReactNode
}

export const PlannerSlotsCtx = createContext<PlannerSlots | null>(null)
export const usePlannerSlots = () => useContext(PlannerSlotsCtx)
