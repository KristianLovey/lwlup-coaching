'use client'
// Prozori planera (katalog, priručnik, formule, klizač) nisu potrebni za prvi prikaz bloka,
// pa su zaseban paket. preloadDialogs ga skine čim preglednik miruje: klik ga već ima.
import dynamic from 'next/dynamic'

const load = () => import('./dialogs')

export const BlockSettingsDialog = dynamic(() => load().then(m => m.BlockSettingsDialog), { ssr: false })
export const ExerciseSettingsDialog = dynamic(() => load().then(m => m.ExerciseSettingsDialog), { ssr: false })
export const FormulaDialog = dynamic(() => load().then(m => m.FormulaDialog), { ssr: false })
export const AddExerciseDialog = dynamic(() => load().then(m => m.AddExerciseDialog), { ssr: false })
export const CopyTargetDialog = dynamic(() => load().then(m => m.CopyTargetDialog), { ssr: false })
export const FatigueInfoDialog = dynamic(() => load().then(m => m.FatigueInfoDialog), { ssr: false })
export const ExerciseInfoDialog = dynamic(() => load().then(m => m.ExerciseInfoDialog), { ssr: false })
export const AccDialog = dynamic(() => load().then(m => m.AccDialog), { ssr: false })
export const HandbookDialog = dynamic(() => load().then(m => m.HandbookDialog), { ssr: false })
export const CopyBlockDialog = dynamic(() => load().then(m => m.CopyBlockDialog), { ssr: false })
export const NewBlockDialog = dynamic(() => load().then(m => m.NewBlockDialog), { ssr: false })

/** Vraća otkazivanje (za useEffect). Safari nema requestIdleCallback. */
export function preloadDialogs(): () => void {
  const run = () => { load().catch(() => { /* bez mreže: učitat će se na klik */ }) }
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: 4000 })
    return () => window.cancelIdleCallback(id)
  }
  const t = window.setTimeout(run, 1500)
  return () => window.clearTimeout(t)
}
