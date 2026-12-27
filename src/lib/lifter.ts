// Samo za server (team/[slug]/page.tsx): klijentske komponente uvoze odavde samo tipove (import type).
import { createPublicClient } from '@/lib/supabase/public'
import { loadTeam } from '@/lib/public-data'
import { fetchOplLifter, matchCompetition, oplUsername, type Comp, type OplRow } from '@/lib/opl'
import { lifterSlug, type AthleteStat } from '@/lib/team-member'
import { fetchHplsRecords, type NationalRecord, type RecordLift } from '@/lib/hpls-records'

export type { NationalRecord, RecordLift }

/**
 * Profil liftera: svi nastupi s OpenPowerliftinga (isti izvor kao dnevni sync),
 * a nastupi s klupskih natjecanja kojih OPL još nema dolaze iz competition_athletes.
 * Ako OPL ne odgovara, stranica se složi samo iz baze.
 */

export const LIFT_KEYS = ['squat', 'bench', 'deadlift'] as const
export type LiftKey = (typeof LIFT_KEYS)[number]
export type MetricKey = LiftKey | 'total' | 'glp'

export type Attempt = { kg: number; ok: boolean }

export type LifterEntry = {
  id: string
  date: string
  meet: string
  /** mjesto i država kako ih piše OPL (država samo za nastupe u inozemstvu) */
  town: string
  country: string
  federation: string
  /** 'SBD' = powerlifting, 'B' = samostalni bench press */
  event: string
  division: string
  weightClass: string
  attempts: Record<LiftKey, Attempt[]>
  squat: number | null
  bench: number | null
  deadlift: number | null
  total: number | null
  glp: number | null
  place: number | null
  /** diskvalifikacija ili nastup bez totala */
  dq: boolean
  url: string | null
  /** disciplina u kojoj je ovdje oboren dotadašnji osobni rekord */
  prs: (LiftKey | 'total')[]
  /** državni rekordi postavljeni na ovom nastupu (HPLS) */
  nr: { lift: RecordLift; standing: boolean }[]
}

export type LifterBest = { kg: number; meet: string | null; date: string | null; made: number; tried: number }

export type LifterProfile = {
  member: AthleteStat
  oplUrl: string | null
  /** od najnovijeg prema najstarijem */
  entries: LifterEntry[]
  /** svi državni rekordi kroz karijeru, jedan po kategoriji (dob, težina, disciplina), od najnovijeg */
  records: NationalRecord[]
  best: Record<LiftKey | 'total', LifterBest>
  prev: { name: string; slug: string } | null
  next: { name: string; slug: string } | null
}

const num = (s: string | undefined) => { const n = parseFloat(s ?? ''); return Number.isFinite(n) ? n : 0 }
const pos = (s: string | undefined) => (num(s) > 0 ? num(s) : null)

const OPL_LIFT = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' } as const

function fromOpl(r: OplRow, i: number): LifterEntry {
  const attempts = (k: LiftKey): Attempt[] => [1, 2, 3]
    .map(n => num(r[`${OPL_LIFT[k]}${n}Kg`])).filter(v => v !== 0)
    .map(v => ({ kg: Math.abs(v), ok: v > 0 })) // minus = neuspjeli pokušaj
  const total = pos(r.TotalKg)
  const dq = total == null || /^(DQ|DD|NS)$/.test(r.Place)
  return {
    id: `${r.Date}-${r.Event}-${i}`,
    date: r.Date, meet: r.MeetName,
    town: r.MeetTown, country: r.MeetCountry === 'Croatia' ? '' : r.MeetCountry,
    federation: r.Federation, event: r.Event, division: r.Division, weightClass: r.WeightClassKg,
    attempts: { squat: attempts('squat'), bench: attempts('bench'), deadlift: attempts('deadlift') },
    squat: pos(r.Best3SquatKg), bench: pos(r.Best3BenchKg), deadlift: pos(r.Best3DeadliftKg),
    total: dq ? null : total, glp: dq ? null : pos(r.Goodlift),
    place: /^\d+$/.test(r.Place) ? Number(r.Place) : null,
    dq, url: null, prs: [], nr: [],
  }
}

type ClubRow = {
  result_squat: number | null; result_bench: number | null; result_deadlift: number | null
  result_total: number | null; result_place: number | null
  competition: Comp & { location: string | null; status: string; results_url: string | null }
}

async function clubResults(memberId: string): Promise<ClubRow[]> {
  const { data, error } = await createPublicClient().from('competition_athletes')
    .select('result_squat, result_bench, result_deadlift, result_total, result_place, competition:competitions(id, name, date, location, status, results_url)')
    .eq('athlete_id', memberId)
  if (error) console.error('lifter: clubResults', error)
  return ((data ?? []) as unknown as ClubRow[]).filter(r => r.competition)
}

/** Isti nastup upisan u dvije divizije (npr. Open i Juniori) broji se jednom, s boljim plasmanom. */
function dedupe(list: LifterEntry[]): LifterEntry[] {
  const seen = new Map<string, LifterEntry>()
  for (const e of list) {
    const k = [e.date, e.meet, e.event, e.squat, e.bench, e.deadlift, e.total].join('|')
    const had = seen.get(k)
    if (!had || (e.place ?? 999) < (had.place ?? 999)) seen.set(k, e)
  }
  return [...seen.values()]
}

/** Bench rekord vrijedi i sa samostalnog bench natjecanja; čučanj, mrtvo i total samo iz SBD-a (kao u lib/opl). */
const counts = (e: LifterEntry, k: LiftKey | 'total') => !e.dq && (e.event === 'SBD' || (k === 'bench' && e.event === 'B'))

function markRecords(asc: LifterEntry[]) {
  for (const k of [...LIFT_KEYS, 'total'] as const) {
    let max = 0
    for (const e of asc) {
      const v = e[k]
      if (v == null || !counts(e, k)) continue
      if (max > 0 && v > max) e.prs.push(k)
      max = Math.max(max, v)
    }
  }
}

/** Rekord ide na najbliži nastup (±14 dana; OPL i HPLS ne pišu uvijek isti dan višednevnog natjecanja). */
function markNational(asc: LifterEntry[], records: NationalRecord[]) {
  for (const r of records) {
    // rekord samostalnog bencha ide na bench nastup, ostali na powerlifting; ako takvog nema, na bilo koji
    const want = r.lift === 'bench' && r.event === 'bp' ? 'B' : 'SBD'
    const near = (e: LifterEntry) => Math.abs(Date.parse(e.date) - Date.parse(r.date)) / 86_400_000
    const pick = (list: LifterEntry[]) => list.filter(e => near(e) <= 14).sort((x, y) => near(x) - near(y))[0] ?? null
    const at = pick(asc.filter(e => e.event === want)) ?? pick(asc)
    const had = at?.nr.find(x => x.lift === r.lift)
    if (had) had.standing ||= r.standing
    else if (at) at.nr.push({ lift: r.lift, standing: r.standing })
  }
}

function bestOf(entries: LifterEntry[], k: LiftKey | 'total', member: AthleteStat): LifterBest {
  let top: LifterEntry | null = null
  for (const e of entries) if (counts(e, k) && (e[k] ?? 0) > (top?.[k] ?? 0)) top = e
  const all = k === 'total' ? [] : entries.flatMap(e => e.attempts[k])
  const tries = { made: all.filter(a => a.ok).length, tried: all.length }
  // Trener može ručno upisati rezultat kojeg OPL još nema: tada vrijedi veći broj (kao na /team)
  if (member[k] > (top?.[k] ?? 0)) return { kg: member[k], meet: null, date: null, ...tries }
  return { kg: top?.[k] ?? 0, meet: top?.meet ?? null, date: top?.date ?? null, ...tries }
}

export async function loadLifter(slug: string): Promise<LifterProfile | null> {
  const team = await loadTeam()
  // prazan tim = baza ne odgovara: greška čuva zadnju dobru verziju stranice, 404 bi se keširao
  if (!team.length) throw new Error('lifter: tim nije učitan')
  const at = team.findIndex(m => lifterSlug(m.name) === slug)
  if (at < 0) return null
  const member = team[at]

  const [opl, club, records] = await Promise.all([
    fetchOplLifter(member.name, AbortSignal.timeout(8000), { next: { revalidate: 86400 } })
      .catch(err => { console.error('lifter: OPL', member.name, err); return null }),
    clubResults(member.id),
    fetchHplsRecords(member.name, { next: { revalidate: 86400 } })
      .catch(err => { console.error('lifter: HPLS', member.name, err); return [] as NationalRecord[] }),
  ])

  const comps = club.map(r => r.competition)
  const matched = new Set<string>()
  const fromO = dedupe((opl?.rows ?? []).map((r, i) => {
    const e = fromOpl(r, i)
    const c = matchCompetition(r, comps)
    if (c) { matched.add(c.id); e.url = comps.find(x => x.id === c.id)?.results_url ?? null }
    return e
  }))
  const fromClub: LifterEntry[] = club
    .filter(r => r.competition.status === 'completed' && !matched.has(r.competition.id)
      && (r.result_total || r.result_squat || r.result_bench || r.result_deadlift || r.result_place))
    .map(r => ({
      id: r.competition.id, date: r.competition.date, meet: r.competition.name.trim(),
      town: (r.competition.location ?? '').replace(/,\s*Hrvatska$/, ''), country: '', federation: '',
      event: r.result_squat || r.result_deadlift ? 'SBD' : 'B', division: '', weightClass: '',
      attempts: { squat: [], bench: [], deadlift: [] },
      squat: r.result_squat, bench: r.result_bench, deadlift: r.result_deadlift,
      total: r.result_total, glp: null, place: r.result_place, dq: !r.result_total,
      url: r.competition.results_url, prs: [], nr: [],
    }))

  const asc = [...fromO, ...fromClub].sort((a, b) => a.date.localeCompare(b.date) || (a.event === 'SBD' ? 1 : -1))
  markRecords(asc)
  markNational(asc, records)

  const link = (m: AthleteStat) => ({ name: m.name, slug: lifterSlug(m.name) })
  const around = (d: number) => (team.length > 1 ? link(team[(at + d + team.length) % team.length]) : null)
  return {
    member,
    oplUrl: opl ? `https://www.openpowerlifting.org/u/${oplUsername(member.name)}` : null,
    entries: asc.reverse(),
    records,
    best: {
      squat: bestOf(asc, 'squat', member), bench: bestOf(asc, 'bench', member),
      deadlift: bestOf(asc, 'deadlift', member), total: bestOf(asc, 'total', member),
    },
    prev: around(-1), next: around(1),
  }
}
