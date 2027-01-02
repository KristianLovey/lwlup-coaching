/**
 * Programiranje bloka (Walterov planer): račun kilaža po serijama, zapis u bazu
 * i tjedni volumen.
 *
 * Izvori: trenerski priručnik "Programiranje blokova" (PDF) i Walterov probni
 * planer (video vodič "Planer treninga · Vodič za trenere"). Gdje se razlikuju,
 * prati se planer, a razlika je navedena uz funkciju.
 *
 * Pravila:
 *   • top set      = e1RM × udio iz RPE tablice (1–7 ponavljanja, RPE 5–10 s polovicama)
 *   • e1RM reda    = kg / udio iz tablice, na 0,1 kg (bez RPE-a ili izvan tablice: prazno)
 *   • back-off     = top set × K × 0,97^n × 0,97^m   (prema zamoru)
 *                    n = redni broj back-offa − 1, m = ponavljanja iznad top seta (najmanje 0)
 *   • svaka serija može imati vlastitu formulu: prema zamoru, fiksni pad od top seta,
 *     pad od prethodne serije, postotak e1RM-a, RPE tablica ili ručna kilaža
 *   • ravne serije varijacije SBD-a: e1RM varijacije × udio iz RPE tablice (kao Projekcije)
 *   • ručno upisana kilaža uvijek ima prednost pred izračunom
 *   • sve kilaže na 2,5 kg
 *
 * Čiste funkcije bez Reacta, baze i importa (Node ih pokreće bez kompajlera),
 * testovi su u tests/block-programming.test.mjs.
 */

// ── RPE tablica ───────────────────────────────────────────────────

/**
 * Udio e1RM-a u postotcima za 1–7 ponavljanja, po cijelom RPE-u. RPE 7–10 i 1–6
 * ponavljanja su iz priručnika (str. 5); RPE 5–6 i 7. ponavljanje iz iste (RTS)
 * tablice kojom računa lifterov ekran (training-setplan.tsx).
 */
export const RPE_TABLE: Record<'5' | '6' | '7' | '8' | '9' | '10', readonly number[]> = {
  '10': [100, 95.5, 92.2, 89.2, 86.3, 83.7, 81.1],
  '9': [95.5, 92.2, 89.2, 86.3, 83.7, 81.1, 78.6],
  '8': [92.2, 89.2, 86.3, 83.7, 81.1, 78.6, 76.2],
  '7': [89.2, 86.3, 83.7, 81.1, 78.6, 76.2, 73.9],
  '6': [86.3, 83.7, 81.1, 78.6, 76.2, 73.9, 70.7],
  '5': [83.7, 81.1, 78.6, 76.2, 73.9, 70.7, 68],
}

export const RPE_MIN = 5
export const RPE_MAX = 10
export const TABLE_MAX_REPS = 7

/**
 * Udio e1RM-a (%) za broj ponavljanja i RPE. Polovice (5,5 … 9,5) su sredina
 * susjednih stupaca. Izvan tablice (više od 7 ponavljanja, RPE ispod 5, korak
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
/** Zadani fiksni pad od top seta, u postotcima. */
export const FIXED_DROP = 10

/** Raspon koeficijenta K po liftu (priručnik). Veći zamor → manji K. */
export const K_RANGE: Record<Lift, { min: number; max: number }> = {
  SQ: { min: 0.9, max: 0.94 },
  BP: { min: 0.93, max: 0.96 },
  DL: { min: 0.85, max: 0.92 },
}
/** Zadani K u planeru (Walterov planer: čučanj 0,93, bench 0,96, mrtvo 0,9). */
export const K_DEFAULT: Record<Group, number> = { SQ: 0.93, BP: 0.96, DL: 0.9, ACC: 0.93 }

/**
 * Faktor back-offa prema zamoru: K × korak^(n + m).
 * index: redni broj back-offa od nule (BO1 → 0); extraReps: ponavljanja iznad top seta.
 *
 * Razlika od priručnika: priručnik kaže da sve back-off serije idu istom težinom
 * s n = broj back-offa − 1. Walterov planer svaku seriju računa zasebno
 * (BO1 × K, BO2 × K × 0,97, BO3 × K × 0,97²), pa ovako i tu.
 */
export function fatigueFactor(k: number, index: number, extraReps = 0, step = BACKOFF_STEP): number {
  return k * step ** (Math.max(0, index) + Math.max(0, extraReps))
}

// ── serije jedne vježbe ───────────────────────────────────────────

/**
 * Metoda vježbe:
 *   fatigue — top set + back-off prema zamoru
 *   fixed   — top set + back-off s fiksnim padom od top seta
 *   flat    — ravne serije; varijacije SBD-a računaju kg iz RPE tablice, ostalo je ručni unos
 */
export type ExerciseMethod = 'fatigue' | 'fixed' | 'flat'

/** Vlastita formula jedne serije (prozor "Formula"). Bez nje serija prati metodu vježbe. */
export type Formula =
  | { kind: 'fatigue'; from?: number | null; k?: number | null; step?: number | null }
  | { kind: 'fixed'; from?: number | null; drop?: number | null }
  | { kind: 'prev'; drop?: number | null }
  | { kind: 'pct'; pct: number }
  | { kind: 'rpe' }

export type ExerciseCalc = {
  /** e1RM iz kojeg se računa automatski top set (za varijaciju već pomnožen njenim postotkom) */
  e1rm: number | null
  method: ExerciseMethod
  /** koeficijent zamora K */
  k: number
  /** faktor po koraku, zadano 0,97 */
  step?: number
  /** fiksni pad u postotcima, zadano 10 */
  drop?: number
  /** ravne serije bez ručne kilaže računaju se iz e1RM-a i RPE tablice (varijacije SBD-a) */
  flatAuto?: boolean
}

export type SetRow = {
  kind: 'top' | 'backoff'
  reps: number | null
  /** ciljani RPE; back-off ga obično nema */
  rpe: number | null
  /** ručno upisana kilaža; kod raspona donja granica */
  kg?: number | null
  /** gornja granica raspona (140–150 kg); samo uz ručnu kilažu */
  kgMax?: number | null
  /** kilaža je ručni unos; zadano: postoji kg */
  manual?: boolean
  /** vlastita formula; null = metoda vježbe */
  f?: Formula | null
}

export type ResolvedSet = {
  /** T1, T2, BO1…; kod ravnih serija redni broj */
  label: string
  kg: number | null
  /** gornja granica raspona; null = jedna kilaža */
  kgMax: number | null
  /** kilaža je izračunata (u planeru ljubičasta), nije ručni unos */
  auto: boolean
  /** procjena iz tog reda; prazna bez RPE-a ili izvan tablice */
  e1rm: number | null
  /** tekst stupca FORMULA: "e1RM × 81,1 %", "T1 × 0,93 × 0,97^2", "Ručno · 160 kg" */
  formula: string
  /** indeks reda od kojeg serija računa (back-off), inače null */
  base: number | null
  /** faktor u odnosu na bazni red, kad serija računa od drugog reda */
  factor: number | null
}

export const isManual = (r: SetRow): boolean => r.manual ?? r.kg != null

/** Serija ima raspon kilaže (trener zadaje 140–150 kg umjesto jedne kilaže). */
export const hasRange = (r: SetRow): boolean =>
  isManual(r) && r.kg != null && r.kgMax != null && r.kgMax > r.kg

/** "140–150" ili "142,5"; prazno bez kilaže. */
export function kgRangeText(kg: number | null | undefined, kgMax?: number | null): string {
  if (kg == null) return ''
  return kgMax != null && kgMax > kg ? `${fmtNum(kg)}–${fmtNum(kgMax)}` : fmtNum(kg)
}

/**
 * Upis u polje kilaže: "142,5" je jedna kilaža, "140-150" (ili 140–150) raspon.
 * Obrnuti raspon se okrene; null = prazno ili nije broj.
 */
export function parseKgInput(text: string): { kg: number; kgMax: number | null } | null {
  const t = text.trim().replace(/,/g, '.')
  if (!t) return null
  const m = /^(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)$/.exec(t)
  if (m) {
    const a = Number(m[1])
    const b = Number(m[2])
    if (!(a > 0) || !(b > 0)) return null
    const lo = Math.min(a, b)
    const hi = Math.max(a, b)
    return { kg: lo, kgMax: hi > lo ? hi : null }
  }
  if (!/^\d+(?:\.\d+)?$/.test(t)) return null
  const n = Number(t)
  return n > 0 ? { kg: n, kgMax: null } : null
}

/** Decimalni zarez, bez nula na kraju: 0,9 · 0,93 · 81,1 · 197,3. */
export const fmtNum = (n: number, decimals = 2): string =>
  String(Math.round(n * 10 ** decimals) / 10 ** decimals).replace('.', ',')
export const fmtFactor = (n: number): string => fmtNum(n, 2)

/** Formula koju serija koristi kad nema vlastite. */
export function defaultFormula(r: SetRow, method: ExerciseMethod, flatAuto = false): Formula | null {
  if (method === 'flat') return flatAuto ? { kind: 'rpe' } : null
  if (r.kind === 'top') return { kind: 'rpe' }
  return method === 'fixed' ? { kind: 'fixed' } : { kind: 'fatigue' }
}

/** Zašto RPE tablica nema udio za red: upute za trenera. */
export function rpeHint(reps: number | null | undefined): string {
  if (reps != null && (reps < 1 || reps > TABLE_MAX_REPS)) return `Upiši kg · tablica do ${TABLE_MAX_REPS} pon.`
  return `Upiši kg ili RPE ${RPE_MIN}–${RPE_MAX}`
}

/** Indeksi top setova i oznake redova (T1, BO1 ili redni broj). */
export function rowLabels(rows: SetRow[], method: ExerciseMethod): string[] {
  let t = 0
  let b = 0
  return rows.map((r, i) => (method === 'flat' ? String(i + 1) : r.kind === 'top' ? `T${++t}` : `BO${++b}`))
}

/**
 * Kilaže, e1RM i formule za sve serije jedne vježbe, redom kojim stoje u tablici.
 *
 * Top set bez ručne kilaže računa se iz e1RM-a; back-off računa od odabranog top
 * seta (zadano: zadnji top set prije njega, inače prvi). Ravne serije varijacije
 * SBD-a bez ručne kilaže računaju se iz RPE tablice (`flatAuto`); ostale ravne
 * serije su ručni unos, osim ako serija ima vlastitu formulu.
 */
export function resolveSets(rows: SetRow[], ex: ExerciseCalc): ResolvedSet[] {
  const labels = rowLabels(rows, ex.method)
  const tops = rows.flatMap((r, i) => (r.kind === 'top' ? [i] : []))
  const boIndex = new Map<number, number>()
  rows.forEach((r, i) => { if (r.kind === 'backoff') boIndex.set(i, boIndex.size) })

  const memo = new Map<number, ResolvedSet>()
  const pending = new Set<number>()

  const pickTop = (from: number | null | undefined, i: number): number | null => {
    if (from != null && tops[from] !== undefined) return tops[from]
    const before = tops.filter(t => t < i)
    return before.length ? before[before.length - 1] : tops.length ? tops[0] : null
  }

  const resolve = (i: number): ResolvedSet => {
    const hit = memo.get(i)
    if (hit) return hit
    const r = rows[i]
    const label = labels[i]
    const done = (kg: number | null, formula: string, base: number | null = null, factor: number | null = null, auto = kg != null): ResolvedSet => {
      const baseReps = base != null ? rows[base].reps : null
      const out: ResolvedSet = { label, kg, kgMax: null, auto, e1rm: e1rmFrom(kg, r.reps ?? baseReps, r.rpe), formula, base, factor }
      memo.set(i, out)
      return out
    }
    if (pending.has(i)) return done(null, 'Kružna formula', null, null, false)
    pending.add(i)

    const f = r.f ?? defaultFormula(r, ex.method, ex.flatAuto)
    if (isManual(r) || !f) {
      const kg = r.kg ?? null
      if (hasRange(r)) {
        // raspon: back-off i e1RM računaju od donje granice, lifter upisuje stvarnu kilažu
        const out = done(kg, `Raspon · ${kgRangeText(kg, r.kgMax)} kg`, null, null, false)
        out.kgMax = r.kgMax!
        return out
      }
      return done(kg, kg != null ? `Ručno · ${fmtNum(kg)} kg` : '—', null, null, false)
    }

    switch (f.kind) {
      case 'rpe': {
        const pct = rpePct(r.reps, r.rpe)
        if (pct == null) return done(null, rpeHint(r.reps))
        if (!ex.e1rm) return done(null, 'Nema e1RM-a')
        return done(plate(ex.e1rm * pct / 100), `e1RM × ${fmtNum(pct)} %`)
      }
      case 'pct': {
        if (!ex.e1rm) return done(null, 'Nema e1RM-a')
        return done(plate(ex.e1rm * f.pct / 100), `e1RM × ${fmtFactor(f.pct / 100)}`)
      }
      case 'fatigue':
      case 'fixed': {
        const base = pickTop(f.from, i)
        if (base == null || base === i) return done(null, 'Nema top seta')
        const baseKg = resolve(base).kg
        const baseReps = rows[base].reps ?? 0
        let factor: number
        let formula: string
        if (f.kind === 'fixed') {
          factor = 1 - (f.drop ?? ex.drop ?? FIXED_DROP) / 100
          formula = `${labels[base]} × ${fmtFactor(factor)}`
        } else {
          const k = f.k ?? ex.k
          const step = f.step ?? ex.step ?? BACKOFF_STEP
          const steps = (boIndex.get(i) ?? 0) + Math.max(0, (r.reps ?? baseReps) - baseReps)
          factor = fatigueFactor(k, steps, 0, step)
          const tail = steps <= 0 ? '' : steps === 1 ? ` × ${fmtFactor(step)}` : ` × ${fmtFactor(step)}^${steps}`
          formula = `${labels[base]} × ${fmtFactor(k)}${tail}`
        }
        return done(baseKg != null ? plate(baseKg * factor) : null, formula, base, factor)
      }
      case 'prev': {
        if (i === 0) return done(null, 'Nema prethodne serije')
        const factor = 1 - (f.drop ?? FIXED_DROP) / 100
        const prevKg = resolve(i - 1).kg
        return done(prevKg != null ? plate(prevKg * factor) : null, `${labels[i - 1]} × ${fmtFactor(factor)}`, i - 1, factor)
      }
    }
  }

  return rows.map((_, i) => resolve(i))
}

/** Smije li red postati back-off: vježba mora zadržati barem jedan top set. */
export function canMakeBackoff(rows: SetRow[], i: number): boolean {
  if (rows[i]?.kind !== 'top') return true
  return rows.filter(r => r.kind === 'top').length > 1
}

// ── zapis u bazu (workout_exercises.set_plan) ─────────────────────

/**
 * Red set_plan-a. `mode/pct/ref` čita i lifterov ekran (training-setplan.ts
 * computeWeights): back-off je postotak ranijeg reda, pa lifterov back-off prati
 * stvarnu kilažu top seta. `w` je planerov zapis serije.
 */
export type StoredRow = {
  mode: 'manual' | 'backoff'
  pct: number
  ref: number
  w?: { kind: 'top' | 'backoff'; manual: boolean; f: Formula | null }
  /** raspon kilaže [od, do]; čita ga i lifterov ekran (sjena "140–150" u polju kg) */
  kgRange?: [number, number]
}

export function encodeRows(rows: SetRow[], resolved: ResolvedSet[]): StoredRow[] {
  return rows.map((r, i) => {
    const s = resolved[i]
    const linked = !isManual(r) && s?.factor != null && s.base != null && s.kg != null
    return {
      mode: linked ? 'backoff' : 'manual',
      pct: linked ? Math.round(s.factor! * 1e6) / 1e4 : 92.5,
      ref: linked ? s.base! : (i > 0 ? i - 1 : 1),
      w: { kind: r.kind, manual: isManual(r), f: r.f ?? null },
      ...(hasRange(r) ? { kgRange: [r.kg!, r.kgMax!] as [number, number] } : {}),
    }
  })
}

export type StoredLog = { weight_kg: number | null; reps: string | null; rpe: number | null; is_top_set: boolean | null }

const numOrNull = (v: unknown): number | null => {
  if (v == null || v === '') return null
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** Ispravan spremljeni raspon [od, do] ili null. */
export function validRange(v: unknown): [number, number] | null {
  if (!Array.isArray(v) || v.length !== 2) return null
  const lo = numOrNull(v[0])
  const hi = numOrNull(v[1])
  return lo != null && hi != null && lo > 0 && hi > lo ? [lo, hi] : null
}

/**
 * Serija iz baze. Planerov zapis (`w`) vraća vrstu, ručni unos i formulu; stari
 * zapisi (prije planera) postaju ručni unos s kilažom iz baze, pa otvaranje
 * starog bloka u planeru ne mijenja nijednu kilažu.
 */
export function decodeRow(stored: unknown, log: StoredLog | undefined, legacyHasTop: boolean): SetRow {
  const s = (stored ?? {}) as Partial<StoredRow>
  const kg = numOrNull(log?.weight_kg)
  const reps = numOrNull(log?.reps)
  const rpe = numOrNull(log?.rpe)
  if (s.w && (s.w.kind === 'top' || s.w.kind === 'backoff')) {
    // raspon iz set_plana, ne iz set_logs: lifterov upis (još bez ✓) ne mijenja trenerov raspon
    const range = s.w.manual ? validRange(s.kgRange) : null
    if (range) return { kind: s.w.kind, reps, rpe, kg: range[0], kgMax: range[1], manual: true, f: null }
    return { kind: s.w.kind, reps, rpe, kg: s.w.manual ? kg : null, manual: !!s.w.manual, f: s.w.f ?? null }
  }
  const kind: SetRow['kind'] = log?.is_top_set || !legacyHasTop ? 'top' : 'backoff'
  return { kind, reps, rpe, kg, manual: true, f: null }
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
