// Samo za server (lib/lifter.ts): državni rekordi liftera iz službenog registra HPLS-a (/api/athletes/<slug>).
import { lifterSlug } from '@/lib/team-member'

export type RecordLift = 'squat' | 'bench' | 'deadlift' | 'total'

export type NationalRecord = {
  date: string
  meet: string
  /** "83", "+84" */
  weightClass: string
  lift: RecordLift
  kg: number
  /** dobne kategorije u kojima rekord vrijedi ("mladi-juniori", "juniori", "seniori"…) */
  ages: string[]
  /** 'bp' = rekord samostalnog bench natjecanja, 'pl' = unutar powerliftinga */
  events: string[]
  equipped: boolean
  /** još nije oboren */
  standing: boolean
}

type Comp = { name: string; start_date: string }
type HplsResult = {
  event: string
  weight_class: string
  competition: Comp
  national_records?: { lift: string; age: string; event: string }[] | null
}
type HplsAthlete = {
  name: string
  results?: HplsResult[]
  records?: { event: string; equipment: string; weight_class: string; age: string; lift: string; kg: number; date: string }[]
  former_records?: { equipment: string; weight_class: string; lift: string; kg: number; date: string; ages: string[]; events: string[]; competition: Comp | null }[]
}

const LIFT: Record<string, RecordLift> = {
  cucanj: 'squat', potisak: 'bench', mrtvo: 'deadlift', total: 'total',
  squat: 'squat', bench: 'bench', deadlift: 'deadlift',
}
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z]/g, '')
const days = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000

export async function fetchHplsRecords(name: string, signal?: AbortSignal, init: RequestInit = { cache: 'no-store' }): Promise<NationalRecord[]> {
  const slug = lifterSlug(name)
  if (!slug) return []
  const res = await fetch(`https://www.hpls-powerlifting.hr/api/athletes/${slug}`, { ...init, signal, headers: { accept: 'application/json', 'user-agent': 'lwlup-coaching (rekordi liftera)' } })
  if (res.status === 404) return []
  if (!res.ok) throw new Error(`HPLS ${slug}: HTTP ${res.status}`)
  const a = (await res.json()) as HplsAthlete
  // isti slug može imati druga osoba sličnog imena
  if (fold(a.name ?? '') !== fold(name)) return []
  const results = a.results ?? []

  const out: NationalRecord[] = (a.former_records ?? []).filter(r => LIFT[r.lift]).map(r => ({
    date: r.date, meet: r.competition?.name ?? '', weightClass: r.weight_class, lift: LIFT[r.lift], kg: r.kg,
    ages: r.ages ?? [], events: r.events ?? [], equipped: r.equipment !== 'classic', standing: false,
  }))

  // Aktualni rekordi dolaze po jednom za svaku dobnu kategoriju i disciplinu, bez natjecanja:
  // spajaju se u jedan, a natjecanje je nastup koji ga ima u national_records
  const now = new Map<string, NationalRecord>()
  for (const r of a.records ?? []) {
    const lift = LIFT[r.lift]
    if (!lift) continue
    const k = [lift, r.weight_class, r.kg, r.date, r.equipment].join('|')
    const had = now.get(k)
    if (had) {
      if (!had.ages.includes(r.age)) had.ages.push(r.age)
      if (!had.events.includes(r.event)) had.events.push(r.event)
      continue
    }
    const set = results.filter(x => x.weight_class === r.weight_class && days(x.competition.start_date, r.date) <= 14)
    const at = set.find(x => x.national_records?.some(n => LIFT[n.lift] === lift && n.age === r.age && n.event === r.event))
      ?? set.sort((x, y) => days(x.competition.start_date, r.date) - days(y.competition.start_date, r.date))[0]
    now.set(k, {
      date: at?.competition.start_date ?? r.date, meet: at?.competition.name ?? '', weightClass: r.weight_class, lift, kg: r.kg,
      ages: [r.age], events: [r.event], equipped: r.equipment !== 'classic', standing: true,
    })
  }
  out.push(...now.values())
  return out.sort((x, y) => y.date.localeCompare(x.date) || y.kg - x.kg)
}
