/**
 * Katalog vježbi Walterovog planera: SBD liftovi s varijacijama i pomoćne vježbe
 * po mišićnim skupinama, s levelom zamora, mišićima i liftovima na koje mogu
 * utjecati. Tu su i pravila za "Mogući utjecaj" i ACC prijedloge.
 *
 * Bez runtime importa: testovi ga učitavaju izravno (tests/planer-catalog.test.mjs).
 * Postotci varijacija prate src/app/training/lift-variations.ts.
 */
import type { Lift, Group } from '@/lib/block-programming'

export type Level = 1 | 2 | 3

export type GroupId =
  | 'SQ' | 'BP' | 'DL'
  | 'prsa' | 'leda' | 'ramena' | 'biceps' | 'triceps' | 'kvadricepsi'
  | 'straznja' | 'gluteusi' | 'listovi' | 'trup' | 'aduktori' | 'ostalo'

export type CatalogItem = {
  key: string
  /** naziv u planeru */
  name: string
  group: GroupId
  level: Level
  muscles: string
  /** liftovi idućeg treninga na koje vježba može utjecati */
  affects: Lift[]
  /** naziv vježbe u bazi (ako je drukčiji od naziva u planeru) */
  db?: string
  /** kategorija vježbe u bazi */
  category: string
  /** SBD: postotak e1RM-a natjecateljskog lifta (natjecateljski = 100) */
  pct?: number
  note?: string
}

/** Dopušteni raspon postotka varijacije (trap bar prelazi 100). */
export const PCT_MIN = 30
export const PCT_MAX = 130

/** Postotci varijacija zadani za blok (blocks.planner.pct): ključ kataloga → %; neispravne vrijednosti se preskaču. */
export function parsePct(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === 'number' && v >= PCT_MIN && v <= PCT_MAX)) as Record<string, number>
}

/** Postotak varijacije u bloku: trenerov ako ga je zadao, inače iz kataloga. Natjecateljski lift je uvijek 100. */
export const pctOf = (item: Pick<CatalogItem, 'key' | 'pct'>, own: Record<string, number>): number | null =>
  (item.pct == null ? null : item.pct === 100 ? 100 : own[item.key] ?? item.pct)

export type GroupInfo = { id: GroupId; label: string; lift?: Lift; blurb: string }

/** SBD liftovi, pa mišićne skupine redom kojim ih planer nudi. */
export const GROUPS: GroupInfo[] = [
  { id: 'SQ', label: 'Čučanj', lift: 'SQ', blurb: 'Natjecateljski čučanj i varijacije' },
  { id: 'BP', label: 'Bench press', lift: 'BP', blurb: 'Natjecateljski bench i varijacije' },
  { id: 'DL', label: 'Mrtvo dizanje', lift: 'DL', blurb: 'Natjecateljsko mrtvo i varijacije' },
  { id: 'prsa', label: 'Prsa', blurb: 'Prsa, prednje rame' },
  { id: 'leda', label: 'Leđa', blurb: 'Latissimus, srednja leđa' },
  { id: 'ramena', label: 'Ramena', blurb: 'Bočno i stražnje rame' },
  { id: 'biceps', label: 'Biceps', blurb: 'Biceps, brahijalis' },
  { id: 'triceps', label: 'Triceps', blurb: 'Sve tri glave tricepsa' },
  { id: 'kvadricepsi', label: 'Kvadricepsi', blurb: 'Prednja loža' },
  { id: 'straznja', label: 'Stražnja loža', blurb: 'Pregibači koljena' },
  { id: 'gluteusi', label: 'Gluteusi', blurb: 'Gluteus maximus i medius' },
  { id: 'listovi', label: 'Listovi', blurb: 'Gastroknemius, soleus' },
  { id: 'trup', label: 'Trup', blurb: 'Stabilizacija trupa' },
  { id: 'aduktori', label: 'Aduktori', blurb: 'Aduktori, posebno za sumo' },
]

export const LIFT_GROUPS: Lift[] = ['SQ', 'BP', 'DL']
export const ACC_GROUPS = GROUPS.filter(g => !g.lift).map(g => g.id)
export const groupLabel = (id: GroupId): string => GROUPS.find(g => g.id === id)?.label ?? 'Ostalo'
export const LIFT_NAME: Record<Lift, string> = { SQ: 'Čučanj', BP: 'Bench press', DL: 'Mrtvo dizanje' }

const SQ_M = 'Kvadricepsi, gluteusi, trup'
const BP_M = 'Prsa, triceps, prednje rame'
const DL_M = 'Stražnja loža, gluteusi, leđa'

/**
 * Prva vježba u skupini je njen prijedlog (ACC prijedlozi pod danom).
 * Natjecateljski lift je prvi u SBD skupini.
 */
export const CATALOG: CatalogItem[] = [
  // ── čučanj ──
  { key: 'sq', name: 'Čučanj', group: 'SQ', level: 3, muscles: SQ_M, affects: ['SQ', 'DL'], db: 'Competition Squat', category: 'Squat', pct: 100 },
  { key: 'sq-pause', name: 'Čučanj s pauzom', group: 'SQ', level: 3, muscles: SQ_M, affects: ['SQ', 'DL'], db: 'Paused Squat', category: 'Squat Variation', pct: 93 },
  { key: 'sq-pause3', name: 'Čučanj s pauzom 3 s', group: 'SQ', level: 3, muscles: SQ_M, affects: ['SQ', 'DL'], db: 'Squat 3cnt', category: 'Squat Variation', pct: 90 },
  { key: 'sq-hb', name: 'High bar čučanj', group: 'SQ', level: 3, muscles: 'Kvadricepsi, gluteusi', affects: ['SQ', 'DL'], db: 'HB Squat', category: 'Squat Variation', pct: 93 },
  { key: 'sq-tempo', name: 'Tempo čučanj', group: 'SQ', level: 3, muscles: SQ_M, affects: ['SQ', 'DL'], db: 'Tempo Squat', category: 'Squat Variation', pct: 90 },
  { key: 'sq-tempo-pause', name: 'Tempo čučanj s pauzom 2 s', group: 'SQ', level: 3, muscles: SQ_M, affects: ['SQ', 'DL'], db: 'Tempo Squat 2cnt', category: 'Squat Variation', pct: 85 },
  { key: 'sq-box', name: 'Box čučanj', group: 'SQ', level: 3, muscles: 'Gluteusi, stražnja loža, trup', affects: ['SQ', 'DL'], db: 'Box Squat', category: 'Squat Variation', pct: 90 },
  { key: 'sq-ssb', name: 'SSB čučanj', group: 'SQ', level: 3, muscles: 'Kvadricepsi, gornja leđa, trup', affects: ['SQ', 'DL'], db: 'SSB Squat', category: 'Squat Variation', pct: 87 },
  { key: 'sq-pin', name: 'Pin čučanj', group: 'SQ', level: 3, muscles: SQ_M, affects: ['SQ', 'DL'], db: 'Pin Squat', category: 'Squat Variation', pct: 87 },
  { key: 'sq-front', name: 'Prednji čučanj', group: 'SQ', level: 3, muscles: 'Kvadricepsi, gornja leđa, trup', affects: ['SQ', 'DL'], db: 'Front Squat', category: 'Squat Variation', pct: 83 },
  // ── bench ──
  { key: 'bp', name: 'Bench press', group: 'BP', level: 2, muscles: BP_M, affects: ['BP'], db: 'Comp Bench', category: 'Bench', pct: 100 },
  { key: 'bp-cg', name: 'Uski bench', group: 'BP', level: 2, muscles: 'Triceps, prsa, prednje rame', affects: ['BP'], db: 'Close Grip Bench', category: 'Bench Variation', pct: 96 },
  { key: 'bp-2s', name: 'Bench s pauzom 2 s', group: 'BP', level: 2, muscles: BP_M, affects: ['BP'], db: 'Bench 2cnt', category: 'Bench Variation', pct: 97 },
  { key: 'bp-3s', name: 'Bench s pauzom 3 s', group: 'BP', level: 2, muscles: BP_M, affects: ['BP'], db: 'Bench 3cnt', category: 'Bench Variation', pct: 95 },
  { key: 'bp-tempo', name: 'Tempo bench', group: 'BP', level: 2, muscles: BP_M, affects: ['BP'], db: 'Tempo Bench', category: 'Bench Variation', pct: 93 },
  { key: 'bp-tempo2', name: 'Tempo bench s pauzom 2 s', group: 'BP', level: 2, muscles: BP_M, affects: ['BP'], db: 'Tempo Bench 2cnt', category: 'Bench Variation', pct: 90 },
  { key: 'bp-tempo3', name: 'Tempo bench s pauzom 3 s', group: 'BP', level: 2, muscles: BP_M, affects: ['BP'], db: 'Tempo Bench 3cnt', category: 'Bench Variation', pct: 88 },
  { key: 'bp-2stop', name: 'Bench s 2 zaustavljanja', group: 'BP', level: 2, muscles: BP_M, affects: ['BP'], db: '2 Stop Bench', category: 'Bench Variation', pct: 92 },
  { key: 'bp-3stop', name: 'Bench s 3 zaustavljanja', group: 'BP', level: 2, muscles: BP_M, affects: ['BP'], db: '3 Stop Bench', category: 'Bench Variation', pct: 90 },
  { key: 'bp-pin', name: 'Pin bench', group: 'BP', level: 2, muscles: 'Prsa, triceps, prednje rame', affects: ['BP'], db: 'Pin Bench', category: 'Bench Variation', pct: 92 },
  { key: 'bp-spoto', name: 'Spoto press', group: 'BP', level: 2, muscles: BP_M, affects: ['BP'], db: 'Spoto Bench', category: 'Bench Variation', pct: 93 },
  { key: 'bp-tshirt', name: 'T-shirt press', group: 'BP', level: 2, muscles: BP_M, affects: ['BP'], db: 'T-Shirt Bench', category: 'Bench Variation', pct: 93 },
  { key: 'bp-larsen', name: 'Larsen press', group: 'BP', level: 2, muscles: 'Prsa, triceps, stabilizacija', affects: ['BP'], db: 'Larsen Bench', category: 'Bench Variation', pct: 92.5 },
  { key: 'bp-feetup', name: 'Bench s podignutim nogama', group: 'BP', level: 2, muscles: 'Prsa, triceps, stabilizacija', affects: ['BP'], db: 'Feet Up Bench', category: 'Bench Variation', pct: 95 },
  { key: 'bp-wide', name: 'Široki bench', group: 'BP', level: 2, muscles: 'Prsa, prednje rame', affects: ['BP'], db: 'Max Grip Bench', category: 'Bench Variation', pct: 98 },
  { key: 'bp-floor', name: 'Floor press', group: 'BP', level: 2, muscles: 'Triceps, prsa', affects: ['BP'], db: 'Floor Press', category: 'Bench Variation', pct: 92.5 },
  { key: 'bp-incline', name: 'Kosi bench', group: 'BP', level: 2, muscles: 'Gornja prsa, prednje rame, triceps', affects: ['BP'], db: 'Incline Bench', category: 'Bench Variation', pct: 80 },
  // ── mrtvo ──
  { key: 'dl', name: 'Mrtvo dizanje', group: 'DL', level: 3, muscles: DL_M, affects: ['SQ', 'DL'], db: 'Conv Deadlift', category: 'Deadlift', pct: 100 },
  { key: 'dl-trap', name: 'Trap bar mrtvo', group: 'DL', level: 3, muscles: 'Kvadricepsi, gluteusi, leđa', affects: ['SQ', 'DL'], db: 'Trap Bar Deadlift', category: 'Deadlift Variation', pct: 107.5 },
  { key: 'dl-block', name: 'Mrtvo s blokova', group: 'DL', level: 3, muscles: 'Leđa, gluteusi, stisak', affects: ['SQ', 'DL'], db: 'Block Deadlift', category: 'Deadlift Variation', pct: 103 },
  { key: 'dl-pause-knee', name: 'Pauza ispod koljena', group: 'DL', level: 3, muscles: DL_M, affects: ['SQ', 'DL'], db: 'Paused Deadlift', category: 'Deadlift Variation', pct: 93 },
  { key: 'dl-pause-floor', name: 'Pauza pri odvajanju', group: 'DL', level: 3, muscles: DL_M, affects: ['SQ', 'DL'], db: 'Paused Deadlift (sa poda)', category: 'Deadlift Variation', pct: 92.5 },
  { key: 'dl-deficit', name: 'Mrtvo s deficitom', group: 'DL', level: 3, muscles: DL_M, affects: ['SQ', 'DL'], db: 'Deficit Deadlift', category: 'Deadlift Variation', pct: 92.5 },
  { key: 'dl-pause-2x', name: 'Mrtvo s dvije pauze', group: 'DL', level: 3, muscles: DL_M, affects: ['SQ', 'DL'], db: 'Double Paused Deadlift', category: 'Deadlift Variation', pct: 88 },
  { key: 'dl-tempo', name: 'Tempo mrtvo', group: 'DL', level: 3, muscles: DL_M, affects: ['SQ', 'DL'], db: 'Tempo Deadlift', category: 'Deadlift Variation', pct: 87.5 },
  { key: 'dl-snatch', name: 'Mrtvo širokim hvatom', group: 'DL', level: 3, muscles: 'Gornja leđa, stražnja loža, gluteusi', affects: ['SQ', 'DL'], db: 'Snatch Grip Deadlift', category: 'Deadlift Variation', pct: 85 },
  { key: 'dl-rdl', name: 'Rumunjsko mrtvo (RDL)', group: 'DL', level: 3, muscles: 'Stražnja loža, gluteusi', affects: ['SQ', 'DL'], db: 'RDL', category: 'Deadlift Variation', pct: 80 },
  { key: 'dl-sldl', name: 'Mrtvo ispruženih nogu (SLDL)', group: 'DL', level: 3, muscles: 'Stražnja loža, gluteusi, leđa', affects: ['SQ', 'DL'], db: 'Stiff Leg Deadlift', category: 'Deadlift Variation', pct: 77.5 },

  // ── prsa (6) ──
  { key: 'pec-deck', name: 'Pec deck', group: 'prsa', level: 1, muscles: 'Prsa', affects: ['BP'], db: 'Pec Dec', category: 'Chest Mid' },
  { key: 'db-bench', name: 'Bench s bučicama', group: 'prsa', level: 2, muscles: 'Prsa, triceps, prednje rame', affects: ['BP'], db: 'DB Chest Press', category: 'Chest Mid' },
  { key: 'incline-db', name: 'Kosi potisak bučicama', group: 'prsa', level: 2, muscles: 'Gornja prsa, prednje rame', affects: ['BP'], db: 'Incline Dumbbell Press', category: 'Chest Upper' },
  { key: 'cable-fly', name: 'Razvlačenje na sajli', group: 'prsa', level: 1, muscles: 'Prsa', affects: ['BP'], db: 'Cable Fly', category: 'Chest Mid' },
  { key: 'machine-press', name: 'Potisak na spravi', group: 'prsa', level: 1, muscles: 'Prsa, triceps', affects: ['BP'], db: 'Machine Chest Press', category: 'Chest Mid' },
  { key: 'wide-dips', name: 'Propadanja za prsa', group: 'prsa', level: 2, muscles: 'Donja prsa, triceps', affects: ['BP'], db: 'Wide Dips', category: 'Chest Lower' },
  // ── leđa (7) ──
  { key: 'row-supported', name: 'Veslanje s osloncem', group: 'leda', level: 1, muscles: 'Srednja leđa, stražnje rame', affects: ['DL', 'BP'], db: 'Chest Supp Row', category: 'Back Mid' },
  { key: 'lat-pulldown', name: 'Povlačenje na lat spravi', group: 'leda', level: 1, muscles: 'Latissimus, biceps', affects: ['BP'], db: 'Lat Pulldown', category: 'Back Lats' },
  { key: 'cable-row', name: 'Veslanje na sajli', group: 'leda', level: 1, muscles: 'Srednja leđa, latissimus', affects: ['DL', 'BP'], db: 'Seated Cable Row', category: 'Back Upper' },
  { key: 'db-row', name: 'Veslanje bučicom', group: 'leda', level: 2, muscles: 'Latissimus, srednja leđa', affects: ['DL', 'BP'], db: 'DB Row', category: 'Back Mid' },
  { key: 'pull-up', name: 'Zgibovi', group: 'leda', level: 2, muscles: 'Latissimus, biceps', affects: ['BP'], db: 'Pull Up', category: 'Back Lats' },
  { key: 'tbar-row', name: 'T-bar veslanje', group: 'leda', level: 2, muscles: 'Srednja leđa, trup', affects: ['DL', 'BP'], db: 'T-Bar Row', category: 'Back Mid' },
  { key: 'bb-row', name: 'Veslanje šipkom', group: 'leda', level: 3, muscles: 'Leđa, stražnja loža, trup', affects: ['DL', 'BP'], db: 'Barbell Row', category: 'Back Mid' },
  // ── ramena (6) ──
  { key: 'lateral-raise', name: 'Bočno podizanje', group: 'ramena', level: 1, muscles: 'Bočno rame', affects: ['BP'], db: 'DB Lateral Raise', category: 'Delts Side' },
  { key: 'face-pull', name: 'Face pull', group: 'ramena', level: 1, muscles: 'Stražnje rame, rotatori', affects: [], db: 'Face Pull', category: 'Delts Rear' },
  { key: 'reverse-fly', name: 'Obrnuto razvlačenje', group: 'ramena', level: 1, muscles: 'Stražnje rame', affects: [], db: 'Reverse Fly', category: 'Delts Rear' },
  { key: 'cable-lateral', name: 'Bočno podizanje na sajli', group: 'ramena', level: 1, muscles: 'Bočno rame', affects: ['BP'], db: 'Cable Lateral Raises', category: 'Delts Side' },
  { key: 'band-pull-apart', name: 'Razvlačenje trake', group: 'ramena', level: 1, muscles: 'Stražnje rame, gornja leđa', affects: [], db: 'Band Pull Apart', category: 'Delts Rear' },
  { key: 'ohp', name: 'Potisak iznad glave', group: 'ramena', level: 2, muscles: 'Prednje rame, triceps', affects: ['BP'], db: 'Shoulder Press', category: 'Delts Front' },
  // ── biceps (5) ──
  { key: 'db-curl', name: 'Pregib bučicama', group: 'biceps', level: 1, muscles: 'Biceps', affects: ['DL'], db: 'Biceps Curl', category: 'Biceps Inner' },
  { key: 'hammer-curl', name: 'Čekić pregib', group: 'biceps', level: 1, muscles: 'Brahijalis, podlaktica', affects: ['DL'], db: 'Hammer Curl', category: 'Biceps Inner' },
  { key: 'cable-curl', name: 'Pregib na sajli', group: 'biceps', level: 1, muscles: 'Biceps', affects: ['DL'], db: 'Cable Curl', category: 'Biceps Outer' },
  { key: 'ez-curl', name: 'Pregib EZ šipkom', group: 'biceps', level: 1, muscles: 'Biceps, brahijalis', affects: ['DL'], db: 'Ez-bar Curl', category: 'Biceps Inner' },
  { key: 'preacher-curl', name: 'Pregib na Scottovoj klupi', group: 'biceps', level: 1, muscles: 'Brahijalis, biceps', affects: ['DL'], db: 'Preacher Curl', category: 'Biceps Brachialis' },
  // ── triceps (5) ──
  { key: 'pushdown', name: 'Triceps na sajli', group: 'triceps', level: 1, muscles: 'Triceps', affects: ['BP'], db: 'Pushdown', category: 'Triceps Lateral' },
  { key: 'overhead-ext', name: 'Triceps iznad glave', group: 'triceps', level: 1, muscles: 'Duga glava tricepsa', affects: ['BP'], db: 'Overhead Extension', category: 'Triceps Long' },
  { key: 'skull-crusher', name: 'Francuski potisak', group: 'triceps', level: 2, muscles: 'Triceps, lakat', affects: ['BP'], db: 'Skull Crusher', category: 'Triceps Long' },
  { key: 'kickback', name: 'Triceps kickback', group: 'triceps', level: 1, muscles: 'Triceps', affects: ['BP'], db: 'Triceps Kickback', category: 'Triceps Lateral' },
  { key: 'dips', name: 'Propadanja', group: 'triceps', level: 2, muscles: 'Triceps, donja prsa', affects: ['BP'], db: 'Dip', category: 'Triceps Lateral' },
  // ── kvadricepsi (6) ──
  { key: 'leg-ext', name: 'Nožna ekstenzija', group: 'kvadricepsi', level: 1, muscles: 'Kvadricepsi', affects: ['SQ', 'DL'], db: 'Leg Extension', category: 'Quads' },
  { key: 'leg-press', name: 'Leg press', group: 'kvadricepsi', level: 2, muscles: 'Kvadricepsi, gluteusi', affects: ['SQ', 'DL'], db: 'Leg Press', category: 'Quads' },
  { key: 'hack-squat', name: 'Hack čučanj', group: 'kvadricepsi', level: 2, muscles: 'Kvadricepsi', affects: ['SQ', 'DL'], db: 'Hack Squat', category: 'Quads' },
  { key: 'belt-squat', name: 'Belt squat', group: 'kvadricepsi', level: 2, muscles: 'Kvadricepsi, gluteusi', affects: ['SQ', 'DL'], db: 'Belt Squat', category: 'Quads' },
  { key: 'lunges', name: 'Iskoraci', group: 'kvadricepsi', level: 2, muscles: 'Kvadricepsi, gluteusi, stabilizacija', affects: ['SQ', 'DL'], db: 'Lunges', category: 'Quads' },
  { key: 'bulgarian', name: 'Bugarski čučanj', group: 'kvadricepsi', level: 3, muscles: 'Kvadricepsi, gluteusi, stabilizacija', affects: ['SQ', 'DL'], db: 'Bulgarian Split Squat', category: 'Quads' },
  // ── stražnja loža (5) ──
  { key: 'leg-curl', name: 'Pregib nogu', group: 'straznja', level: 1, muscles: 'Stražnja loža', affects: ['DL'], db: 'Leg Curl', category: 'Hamstring' },
  { key: 'seated-leg-curl', name: 'Pregib nogu sjedeći', group: 'straznja', level: 1, muscles: 'Stražnja loža', affects: ['DL'], db: 'Seated Leg Curl', category: 'Hamstring' },
  { key: 'back-ext-ham', name: 'Hiperekstenzija za ložu', group: 'straznja', level: 2, muscles: 'Stražnja loža, gluteusi', affects: ['DL'], db: 'Hyper Back Ext', category: 'Hamstring' },
  { key: 'db-rdl', name: 'Rumunjsko mrtvo bučicama', group: 'straznja', level: 2, muscles: 'Stražnja loža, gluteusi', affects: ['DL'], db: 'DB RDL', category: 'Hamstring' },
  { key: 'nordic', name: 'Nordijski pregib', group: 'straznja', level: 3, muscles: 'Stražnja loža, izražen ekscentrični rad', affects: ['DL'], db: 'Nordic Curl', category: 'Hamstring' },
  // ── gluteusi (5) ──
  { key: 'glute-bridge', name: 'Glute bridge', group: 'gluteusi', level: 1, muscles: 'Gluteusi', affects: ['SQ', 'DL'], db: 'Glute Bridge', category: 'Glute' },
  { key: 'abduction', name: 'Abdukcija na spravi', group: 'gluteusi', level: 1, muscles: 'Gluteus medius', affects: [], db: 'Abduction Machine', category: 'Glute' },
  { key: 'cable-kickback', name: 'Kickback na sajli', group: 'gluteusi', level: 1, muscles: 'Gluteusi', affects: ['DL'], db: 'Cable Kickback', category: 'Glute' },
  { key: 'hip-thrust', name: 'Hip thrust', group: 'gluteusi', level: 2, muscles: 'Gluteusi, stražnja loža', affects: ['SQ', 'DL'], db: 'Hip Thrust', category: 'Glute' },
  { key: 'step-up', name: 'Step up', group: 'gluteusi', level: 2, muscles: 'Gluteusi, kvadricepsi', affects: ['SQ', 'DL'], db: 'Step Ups', category: 'Quads' },
  // ── listovi (2) ──
  { key: 'calf-standing', name: 'Stojeće podizanje na prste', group: 'listovi', level: 1, muscles: 'Listovi', affects: [], db: 'Standing Calf Raise', category: 'Calves' },
  { key: 'calf-seated', name: 'Sjedeće podizanje na prste', group: 'listovi', level: 1, muscles: 'Soleus', affects: [], db: 'Seated Calf Raise', category: 'Calves' },
  // ── trup (5) ──
  { key: 'plank', name: 'Plank', group: 'trup', level: 1, muscles: 'Stabilizacija trupa', affects: ['SQ', 'DL'], db: 'Plank', category: 'Core' },
  { key: 'cable-crunch', name: 'Trbušnjaci na sajli', group: 'trup', level: 1, muscles: 'Trbuh', affects: ['SQ', 'DL'], db: 'Crunches na kablovima', category: 'Core' },
  { key: 'russian-twist', name: 'Ruski twist', group: 'trup', level: 1, muscles: 'Kosi trbušni', affects: ['SQ', 'DL'], db: 'Russian Twist', category: 'Core' },
  { key: 'leg-raise', name: 'Podizanje nogu', group: 'trup', level: 2, muscles: 'Trbuh, pregibači kuka', affects: ['SQ', 'DL'], db: 'Leg Raises', category: 'Core' },
  { key: 'hyperext', name: 'Hiperekstenzija', group: 'trup', level: 2, muscles: 'Uspravljači trupa, gluteusi', affects: ['SQ', 'DL'], db: 'Hyperextension', category: 'Erectors' },
  // ── aduktori (2) ──
  { key: 'adduction', name: 'Adukcija na spravi', group: 'aduktori', level: 1, muscles: 'Aduktori, posebno za sumo', affects: ['SQ', 'DL'], db: 'Adductor Machine', category: 'Adductors' },
  { key: 'copenhagen', name: 'Copenhagen plank', group: 'aduktori', level: 2, muscles: 'Aduktori, stabilizacija', affects: ['SQ', 'DL'], db: 'Copenhagen Plank', category: 'Adductors' },
]

export const itemsOf = (g: GroupId): CatalogItem[] => CATALOG.filter(i => i.group === g)
export const catalogItem = (key: string | null | undefined): CatalogItem | null => (key ? CATALOG.find(i => i.key === key) ?? null : null)
export const dbName = (i: CatalogItem): string => i.db ?? i.name

/** Kategorija vježbe u bazi → skupina, za vježbe kojih nema u katalogu. */
const CATEGORY_GROUP: Record<string, GroupId> = {
  'Squat': 'SQ', 'Squat Variation': 'SQ', 'Bench': 'BP', 'Bench Variation': 'BP', 'Deadlift': 'DL', 'Deadlift Variation': 'DL',
  'Chest Upper': 'prsa', 'Chest Mid': 'prsa', 'Chest Lower': 'prsa',
  'Back Mid': 'leda', 'Back Upper': 'leda', 'Back Lats': 'leda',
  'Delts Front': 'ramena', 'Delts Side': 'ramena', 'Delts Rear': 'ramena',
  'Biceps Inner': 'biceps', 'Biceps Outer': 'biceps', 'Biceps Brachialis': 'biceps',
  'Triceps Long': 'triceps', 'Triceps Lateral': 'triceps', 'Triceps Medial': 'triceps',
  'Quads': 'kvadricepsi', 'Hamstring': 'straznja', 'Glute': 'gluteusi', 'Calves': 'listovi',
  'Core': 'trup', 'Erectors': 'trup', 'Adductors': 'aduktori',
}

const GROUP_DEFAULT: Record<GroupId, { level: Level; muscles: string; affects: Lift[] }> = {
  SQ: { level: 3, muscles: SQ_M, affects: ['SQ', 'DL'] },
  BP: { level: 2, muscles: BP_M, affects: ['BP'] },
  DL: { level: 3, muscles: DL_M, affects: ['SQ', 'DL'] },
  prsa: { level: 1, muscles: 'Prsa', affects: ['BP'] },
  leda: { level: 1, muscles: 'Leđa', affects: ['DL', 'BP'] },
  ramena: { level: 1, muscles: 'Ramena', affects: ['BP'] },
  biceps: { level: 1, muscles: 'Biceps', affects: ['DL'] },
  triceps: { level: 1, muscles: 'Triceps', affects: ['BP'] },
  kvadricepsi: { level: 2, muscles: 'Kvadricepsi', affects: ['SQ', 'DL'] },
  straznja: { level: 1, muscles: 'Stražnja loža', affects: ['DL'] },
  gluteusi: { level: 1, muscles: 'Gluteusi', affects: ['SQ', 'DL'] },
  listovi: { level: 1, muscles: 'Listovi', affects: [] },
  trup: { level: 1, muscles: 'Trup', affects: ['SQ', 'DL'] },
  aduktori: { level: 1, muscles: 'Aduktori', affects: ['SQ', 'DL'] },
  ostalo: { level: 1, muscles: '—', affects: [] },
}

export type DbExercise = { id: string; name: string; category: string }

/**
 * Opis vježbe iz baze: stavka kataloga kad se naziv i kategorija poklapaju,
 * inače skupina po kategoriji. Natjecateljski lift ima pct 100; varijacija bez
 * poznatog postotka nema ga (kilaže se tada upisuju ručno).
 */
export function describeExercise(ex: DbExercise): CatalogItem {
  const n = ex.name.trim().toLowerCase()
  const hit = CATALOG.find(i => dbName(i).toLowerCase() === n && i.category === ex.category)
    ?? CATALOG.find(i => i.name.toLowerCase() === n)
  if (hit) return hit
  const group = CATEGORY_GROUP[ex.category] ?? 'ostalo'
  const d = GROUP_DEFAULT[group]
  const comp = ex.category === 'Squat' || ex.category === 'Bench' || ex.category === 'Deadlift'
  return { key: `db:${ex.id}`, name: ex.name, group, level: d.level, muscles: d.muscles, affects: d.affects, db: ex.name, category: ex.category, pct: comp ? 100 : undefined }
}

/** Vježba iz baze za stavku kataloga (naziv i kategorija; inače samo naziv). */
export function findDbExercise(item: CatalogItem, all: DbExercise[]): DbExercise | null {
  if (item.key.startsWith('db:')) return all.find(e => e.id === item.key.slice(3)) ?? null
  const n = dbName(item).toLowerCase()
  return all.find(e => e.name.trim().toLowerCase() === n && e.category === item.category)
    ?? all.find(e => e.name.trim().toLowerCase() === n) ?? null
}

/** SBD skupina vježbe ili ACC. */
export const volumeGroup = (g: GroupId): Group => (g === 'SQ' || g === 'BP' || g === 'DL' ? g : 'ACC')

// ── idući trening ─────────────────────────────────────────────────

export type PlanDayRef = {
  /** datum treninga, YYYY-MM-DD */
  date: string
  dayName: string
  /** vježbe redom: skupina i naziv */
  exercises: { group: GroupId; name: string }[]
}

const dayMs = 86_400_000
const toDay = (d: string): number => Math.round(Date.parse(d.slice(0, 10) + 'T00:00:00Z') / dayMs)

/** Idući trening nakon zadanog (po datumu), s razmakom u danima. */
export function nextTraining(days: PlanDayRef[], date: string): { day: PlanDayRef; gap: number } | null {
  const base = toDay(date)
  let best: { day: PlanDayRef; gap: number } | null = null
  for (const d of days) {
    const gap = toDay(d.date) - base
    if (gap > 0 && (!best || gap < best.gap)) best = { day: d, gap }
  }
  return best
}

/** "sutra" ili naziv dana idućeg treninga. */
export const whenLabel = (n: { day: PlanDayRef; gap: number }): string => (n.gap === 1 ? 'sutra' : n.day.dayName.toLowerCase())

/**
 * Mogući utjecaj vježbe na idući trening: prva vježba idućeg treninga čiji je
 * lift među onima na koje vježba utječe.
 */
export function possibleImpact(affects: Lift[], next: { day: PlanDayRef; gap: number } | null): string | null {
  if (!next || affects.length === 0) return null
  const hit = next.day.exercises.find(e => (affects as string[]).includes(e.group))
  return hit ? hit.name : null
}

/** SBD liftovi treninga, redom pojavljivanja. */
export const liftsOf = (d: PlanDayRef): Lift[] => {
  const out: Lift[] = []
  for (const e of d.exercises) if ((e.group === 'SQ' || e.group === 'BP' || e.group === 'DL') && !out.includes(e.group)) out.push(e.group)
  return out
}

/** Prvi SBD trening u iduća tri dana. */
export function nextSbdWithin3(days: PlanDayRef[], date: string): { day: PlanDayRef; gap: number; lifts: Lift[] } | null {
  const base = toDay(date)
  const cands = days
    .map(d => ({ day: d, gap: toDay(d.date) - base, lifts: liftsOf(d) }))
    .filter(c => c.gap > 0 && c.gap <= 3 && c.lifts.length > 0)
    .sort((a, b) => a.gap - b.gap)
  return cands[0] ?? null
}

// ── ACC prijedlozi ────────────────────────────────────────────────

export type AccSuggestion = { group: GroupId; item: CatalogItem; overlap: Lift[] }

/**
 * Prijedlozi pomoćnih vježbi za dan:
 *   • bez skupina koje već ima taj dan ili idući SBD trening
 *   • prednost skupinama s manje ACC serija u tjednu, pa onima bez preklapanja
 *     s idućim SBD treningom, pa redu u katalogu
 *   • prijedlog skupine je njena prva vježba levela 1–2; level 3 samo bez preklapanja
 * Prva tri su prijedlozi, ostale skupine idu pod "Ostale skupine".
 */
export function accSuggestions(args: {
  dayGroups: GroupId[]
  nextGroups: GroupId[]
  weekAccSets: Partial<Record<GroupId, number>>
  nextLifts: Lift[]
}): { picks: AccSuggestion[]; rest: AccSuggestion[] } {
  const skip = new Set([...args.dayGroups, ...args.nextGroups])
  const list: (AccSuggestion & { sets: number; order: number })[] = []
  ACC_GROUPS.forEach((g, order) => {
    if (skip.has(g)) return
    const items = itemsOf(g)
    const overlapOf = (i: CatalogItem) => i.affects.filter(l => args.nextLifts.includes(l))
    const item = items.find(i => i.level < 3 || overlapOf(i).length === 0)
    if (!item) return
    list.push({ group: g, item, overlap: overlapOf(item), sets: args.weekAccSets[g] ?? 0, order })
  })
  list.sort((a, b) => a.sets - b.sets || Number(a.overlap.length > 0) - Number(b.overlap.length > 0) || a.order - b.order)
  const out = list.map(({ group, item, overlap }) => ({ group, item, overlap }))
  return { picks: out.slice(0, 3), rest: out.slice(3) }
}
