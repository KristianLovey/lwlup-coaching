// Skok iz tjednog pregleda u klasični editor: otvori tjedan, dan i serije vježbe.
// Sidra (WeekPanel, WorkoutCard, ExerciseRow) se montiraju tek kad se roditelj otvori,
// pa zadnji skok vrijedi kratko vrijeme i za sidra koja se pojave nakon njega.

export type FocusTarget = { week?: string; day?: string; ex?: string }
export type FocusEvent = { target: FocusTarget; closeWeek?: string; at: number; seq: number }

const LIVE_MS = 1500

export class FocusBus {
  private ev: FocusEvent | null = null
  private seq = 0
  private listeners = new Set<() => void>()

  emit(target: FocusTarget, closeWeek?: string): void {
    this.ev = { target, closeWeek, at: Date.now(), seq: ++this.seq }
    this.listeners.forEach(fn => fn())
  }

  /** Zadnji skok dok je još svjež. */
  current(): FocusEvent | null {
    return this.ev && Date.now() - this.ev.at < LIVE_MS ? this.ev : null
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }
}
