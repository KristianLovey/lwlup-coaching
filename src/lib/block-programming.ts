/**
 * Programiranje bloka (Walterov planer) — račun kilaža po serijama i tjedni volumen.
 *
 * Izvori: trenerski priručnik "Programiranje blokova" (PDF) i Walterov probni
 * planer (video vodič "Planer treninga · Vodič za trenere"). Gdje se razlikuju,
 * prati se planer, a razlika je navedena uz funkciju.
 *
 * Pravila:
 *   • top set      = e1RM × udio iz RPE tablice (1–6 ponavljanja, RPE 7–10 s polovicama)
 *   • e1RM reda    = kg / udio iz tablice, na 0,1 kg (bez RPE-a ili izvan tablice: prazno)
 *   • back-off     = top set × K × 0,97^n × 0,97^m  (prema zamoru)
 *                    ili top set × 0,90             (fiksni pad od 10 %)
 *                    n = redni broj back-offa − 1, m = ponavljanja iznad top seta (najmanje 0)
 *   • ručno upisana kilaža uvijek ima prednost pred izračunom
 *   • sve kilaže na 2,5 kg
 *
 * Čiste funkcije bez Reacta, baze i importa (Node ih pokreće bez kompajlera),
 * testovi su u tests/block-programming.test.mjs.
 */

// ── RPE tablica ───────────────────────────────────────────────────

/** Udio e1RM-a u postotcima za 1–6 ponavljanja, po cijelom RPE-u (priručnik, str. 5). */
export const RPE_TABLE: Record<'7' | '8' | '9' | '10', readonly number[]> = {
  '10': [100, 95.5, 92.2, 89.2, 86.3, 83.7],
  '9': [95.5, 92.2, 89.2, 86.3, 83.7, 81.1],
  '8': [92.2, 89.2, 86.3, 83.7, 81.1, 78.6],
  '7': [89.2, 86.3, 83.7, 81.1, 78.6, 76.2],
}

export const RPE_MIN = 7
export const RPE_MAX = 10
export const TABLE_MAX_REPS = 6

/**
 * Udio e1RM-a (%) za broj ponavljanja i RPE. Polovice (7,5 / 8,5 / 9,5) su sredina
 * susjednih stupaca. Izvan tablice (više od 6 ponavljanja, RPE ispod 7, korak
 * koji nije pola) vraća null: tu trener upisuje kilažu ručno.
 */
export function rpePct(reps: number | null | undefined, rpe: number | null | undefined): number | null {
  if (reps == null || rpe == null) return null
  if (!Number.isInteger(reps) || reps < 1 || reps > TABLE_MAX_REPS) return null
  if (rpe < RPE_MIN || rpe > RPE_MAX || !Number.isInteger(rpe * 2)) return null
  const lo = RPE_TABLE[String(Math.floor(rpe)) as keyof typeof RPE_TABLE][reps - 1]
  if (Number.isInteger(rpe)) return lo
  const hi = RPE_TABLE[String(Math.ceil(rpe)) as keyof typeof RPE_TABLE][reps - 1]
  return Math.round(((lo + hi) / 2) * 100) / 100
}

// ── zaokruživanje i e1RM ──────────────────────────────────────────

/** Na najbliže 2,5 kg (pola gore). Epsilon pazi da 146,25 ne postane 58,4999… */
export const plate = (kg: number): number => Math.round(kg / 2.5 + 1e-9) * 2.5

const tenth = (n: number): number => Math.round(n * 10 + 1e-9) / 10

/** Procijenjeni 1RM iz jednog reda: 162,5 kg × 5 @8 → 200,4. */
export function e1rmFrom(kg: number | null | undefined, reps: number | null | undefined, rpe: number | null | undefined): number | null {
  const pct = rpePct(reps, rpe)
  if (!kg || kg <= 0 || pct == null) return null
  return tenth(kg / (pct / 100))
}

/** Automatski top set: e1RM 200 kg, 5 @7 → 200 × 0,786 → 157,5 kg. */
export function topSetKg(e1rm: number | null | undefined, reps: number | null | undefined, rpe: number | null | undefined): number | null {
  const pct = rpePct(reps, rpe)
  if (!e1rm || e1rm <= 0 || pct == null) return null
  return plate(e1rm * pct / 100)
}

// ── back-off ──────────────────────────────────────────────────────

export type Lift = 'SQ' | 'BP' | 'DL'
export type Group = Lift | 'ACC'

/** Faktor po koraku i po dodatnom ponavljanju. */
export const BACKOFF_STEP = 0.97
/** Fiksni pad: top set × 0,90. */
export const FIXED_FACTOR = 0.9

/** Raspon koeficijenta K po liftu. Veći zamor → manji K. */
export const K_RANGE: Record<Lift, { min: number; max: number }> = {
  SQ: { min: 0.9, max: 0.94 },
  BP: { min: 0.93, max: 0.96 },
  DL: { min: 0.85, max: 0.92 },
}

export type BackoffMethod = 'fatigue' | 'fixed'

/**
 * Faktor jednog back-offa u odnosu na top set od kojeg računa.
 * index: redni broj back-offa od nule (BO1 → 0); extraReps: ponavljanja iznad top seta.
 *
 * Razlika od priručnika: priručnik kaže da sve back-off serije idu istom težinom
 * s n = broj back-offa − 1 (tri serije → sve × K × 0,97²). Walterov planer svaku
 * seriju računa zasebno (BO1 × K, BO2 × K × 0,97, BO3 × K × 0,97²), pa ovako i tu.
 */
export function backoffFactor(method: BackoffMethod, k: number, index: number, extraReps = 0, step = BACKOFF_STEP): number {
  if (method === 'fixed') return FIXED_FACTOR
  return k * step ** (Math.max(0, index) + Math.max(0, extraReps))
}

// ── serije jedne vježbe ───────────────────────────────────────────

/**
 * Metoda vježbe:
 *   fatigue — top set + back-off prema zamoru
 *   fixed   — top set + back-off s fiksnim padom od 10 %
 *   flat    — ravne serije, ručni unos (sve serije istom težinom)
 */
export type ExerciseMethod = BackoffMethod | 'flat'

export type ExerciseCalc = {
  /** e1RM iz kojeg se računa automatski top set (za varijaciju već pomnožen njenim postotkom) */
  e1rm: number | null
  method: ExerciseMethod
  /** koeficijent zamora K */
  k: number
  /** faktor po koraku, zadano 0,97 */
  step?: number
}

export type SetRow = {
  kind: 'top' | 'backoff'
  reps: number | null
  /** ciljani RPE; back-off ga obično nema */
  rpe: number | null
  /** ručno upisana kilaža; null = automatski */
  kg: number | null
  /** samo back-off: od kojeg top seta računa (0 = T1); null = zadnji top set prije reda */
  from?: number | null
  /** samo back-off: vlastita formula iz prozora "Formula"; null = metoda vježbe */
  method?: BackoffMethod | null
  k?: number | null
  step?: number | null
}

export type ResolvedSet = {
  /** T1, T2, BO1…; kod ravnih serija redni broj */
  label: string
  kg: number | null
  /** kilaža je izračunata (u planeru ljubičasta), nije ručni unos */
  auto: boolean
  /** procjena iz tog reda; prazna bez RPE-a ili izvan tablice */
  e1rm: number | null
  /** tekst stupca FORMULA: "e1RM × 81,1 %", "T1 × 0,93 × 0,97^2", "Ručno · 160 kg" */
  formula: string
  /** indeks reda od kojeg back-off računa; null za top set i ravne serije */
  base: number | null
}

/** Decimalni zarez; koeficijenti (K, 0,90, 0,97) uvijek s dvije decimale. */
export const fmtNum = (n: number, decimals = 2): string =>
  String(Math.round(n * 10 ** decimals) / 10 ** decimals).replace('.', ',')
export const fmtFactor = (n: number): string => n.toFixed(2).replace('.', ',')

const manualFormula = (kg: number) => `Ručno · ${fmtNum(kg)} kg`

function backoffFormula(baseLabel: string, method: BackoffMethod, k: number, steps: number, step: number): string {
  if (method === 'fixed') return `${baseLabel} × ${fmtFactor(FIXED_FACTOR)}`
  const tail = steps <= 0 ? '' : steps === 1 ? ` × ${fmtFactor(step)}` : ` × ${fmtFactor(step)}^${steps}`
  return `${baseLabel} × ${fmtFactor(k)}${tail}`
}

/**
 * Kilaže, e1RM i formule za sve serije jedne vježbe, redom kojim stoje u tablici.
 *
 * Top set bez ručne kilaže računa se iz e1RM-a; back-off računa od odabranog top
 * seta (zadano: zadnji top set prije njega, inače prvi). Ravne serije su ručni unos.
 */
export function resolveSets(rows: SetRow[], ex: ExerciseCalc): ResolvedSet[] {
  const step0 = ex.step ?? BACKOFF_STEP

  if (ex.method === 'flat') {
    return rows.map((r, i) => ({
      label: String(i + 1),
      kg: r.kg,
      auto: false,
      e1rm: e1rmFrom(r.kg, r.reps, r.rpe),
      formula: r.kg != null ? manualFormula(r.kg) : '—',
      base: null,
    }))
  }

  const tops = rows.flatMap((r, i) => (r.kind === 'top' ? [i] : []))
  const topNo = new Map(tops.map((rowIdx, n) => [rowIdx, n]))
  const out: ResolvedSet[] = []

  // prvo top setovi: back-off može računati i od top seta koji stoji ispod njega
  const topKg = new Map<number, number | null>()
  for (const i of tops) {
    const r = rows[i]
    topKg.set(i, r.kg ?? topSetKg(ex.e1rm, r.reps, r.rpe))
  }

  let boIndex = 0
  rows.forEach((r, i) => {
    if (r.kind === 'top') {
      const kg = topKg.get(i) ?? null
      const pct = rpePct(r.reps, r.rpe)
      out.push({
        label: `T${(topNo.get(i) ?? 0) + 1}`,
        kg,
        auto: r.kg == null && kg != null,
        e1rm: e1rmFrom(kg, r.reps, r.rpe),
        formula: r.kg != null ? manualFormula(r.kg) : pct != null && ex.e1rm ? `e1RM × ${fmtNum(pct)} %` : '—',
        base: null,
      })
      return
    }

    const index = boIndex++
    const label = `BO${index + 1}`
    const pick = r.from != null ? tops[r.from] : undefined
    const before = tops.filter(t => t < i)
    const base = pick ?? (before.length ? before[before.length - 1] : tops[0])

    if (r.kg != null) {
      out.push({ label, kg: r.kg, auto: false, e1rm: e1rmFrom(r.kg, r.reps, r.rpe), formula: manualFormula(r.kg), base: base ?? null })
      return
    }
    if (base == null) {
      out.push({ label, kg: null, auto: false, e1rm: null, formula: 'Nema top seta', base: null })
      return
    }

    const baseRow = rows[base]
    const baseKg = topKg.get(base) ?? null
    const method: BackoffMethod = r.method ?? (ex.method === 'fixed' ? 'fixed' : 'fatigue')
    const k = r.k ?? ex.k
    const step = r.step ?? step0
    const extraReps = Math.max(0, (r.reps ?? baseRow.reps ?? 0) - (baseRow.reps ?? 0))
    const steps = index + extraReps
    const kg = baseKg != null ? plate(baseKg * backoffFactor(method, k, index, extraReps, step)) : null

    out.push({
      label,
      kg,
      auto: kg != null,
      e1rm: e1rmFrom(kg, r.reps ?? baseRow.reps, r.rpe),
      formula: backoffFormula(`T${(topNo.get(base) ?? 0) + 1}`, method, k, steps, step),
      base,
    })
  })
  return out
}

/** Smije li red postati back-off: vježba mora zadržati barem jedan top set. */
export function canMakeBackoff(rows: SetRow[], i: number): boolean {
  if (rows[i]?.kind !== 'top') return true
  return rows.filter(r => r.kind === 'top').length > 1
}

// ── tjedni volumen ────────────────────────────────────────────────

export type Range = { min: number; max: number }

/** Radne serije tjedno (top set + back-off; bliske varijacije se pribrajaju liftu). */
export const WEEKLY_SETS: Record<Lift, Range> = {
  SQ: { min: 8, max: 15 },
  BP: { min: 10, max: 20 },
  DL: { min: 4, max: 10 },
}
/** Treninga tjedno s tim liftom. */
export const WEEKLY_FREQ: Record<Lift, Range> = {
  SQ: { min: 2, max: 3 },
  BP: { min: 2, max: 4 },
  DL: { min: 1, max: 2 },
}
/** Najviše ponavljanja po seriji. */
export const MAX_REPS: Record<Lift, number> = { SQ: 6, BP: 8, DL: 6 }

export type VolumeStatus = 'ispod' | 'u-rasponu' | 'iznad'

export const rangeStatus = (n: number, r: Range): VolumeStatus => (n < r.min ? 'ispod' : n > r.max ? 'iznad' : 'u-rasponu')

export type WeekVolume = {
  lifts: Record<Lift, { sets: number; days: number; status: VolumeStatus }>
  /** pomoćne vježbe, vode se zasebno */
  acc: number
  total: number
}

/** Tjedni volumen: po danu popis vježbi s grupom (SQ/BP/DL/ACC) i brojem serija. */
export function weeklyVolume(days: { group: Group; sets: number }[][]): WeekVolume {
  const sets: Record<Group, number> = { SQ: 0, BP: 0, DL: 0, ACC: 0 }
  const freq: Record<Lift, number> = { SQ: 0, BP: 0, DL: 0 }
  for (const day of days) {
    const seen = new Set<Group>()
    for (const e of day) {
      const n = Math.max(0, Math.round(e.sets) || 0)
      if (!n) continue
      sets[e.group] += n
      seen.add(e.group)
    }
    for (const l of ['SQ', 'BP', 'DL'] as const) if (seen.has(l)) freq[l]++
  }
  const lift = (l: Lift) => ({ sets: sets[l], days: freq[l], status: rangeStatus(sets[l], WEEKLY_SETS[l]) })
  return {
    lifts: { SQ: lift('SQ'), BP: lift('BP'), DL: lift('DL') },
    acc: sets.ACC,
    total: sets.SQ + sets.BP + sets.DL + sets.ACC,
  }
}

// ── zone intenziteta ──────────────────────────────────────────────

export type IntensityZone = 'tehnika' | 'snaga' | 'specificnost'

/** 65–80 % tehnika i volumen, 80–90 % razvoj snage, 90 % i više specifičnost. */
export function intensityZone(pctOf1rm: number): IntensityZone | null {
  if (pctOf1rm >= 90) return 'specificnost'
  if (pctOf1rm >= 80) return 'snaga'
  if (pctOf1rm >= 65) return 'tehnika'
  return null
}
