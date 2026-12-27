// Samo za server (lib/lifter.ts): državni rekordi liftera iz službenog registra HPLS-a.
// /api/athletes/<slug> daje rekorde, /api/records/history slijed rekorda po kategoriji (za prethodni rekord).
import { lifterSlug } from '@/lib/team-member'

export type RecordLift = 'squat' | 'bench' | 'deadlift' | 'total'

export type NationalRecord = {
  date: string
  meet: string
  /** "83", "+84" */
  weightClass: string
  lift: RecordLift
  kg: number
  /** dobna kategorija: "mladi-juniori", "juniori", "seniori", "veterani-1"… */
  age: string
  /** 'bp' = rekord samostalnog bench natjecanja, 'pl' = unutar powerliftinga */
  event: string
  equipped: boolean
  /** još nije oboren */
  standing: boolean
  /** rekord koji je ovaj srušio; null = prvi zapisani u kategoriji, undefined = nepoznato */
  prev?: { kg: number; name: string; date: string } | null
}

const API = 'https://www.hpls-powerlifting.hr/api'
type Comp = { name: string; start_date: string }
type HplsAthlete = {
  name: string
  sex: string
  results?: { weight_class: string; competition: Comp; national_records?: { lift: string; age: string; event: string }[] | null }[]
  records?: { event: string; equipment: string; weight_class: string; age: string; lift: string; kg: number; date: string }[]
  former_records?: { equipment: string; weight_class: string; lift: string; kg: number; date: string; ages: string[]; events: string[]; competition: Comp | null }[]
}
type History = { cells?: { weight_class: string; lift: string; history: { kg: number; name: string; date: string }[] }[] }

const LIFT: Record<string, RecordLift> = {
  cucanj: 'squat', potisak: 'bench', mrtvo: 'deadlift', total: 'total',
  squat: 'squat', bench: 'bench', deadlift: 'deadlift',
}
const HPLS_LIFT: Record<RecordLift, string> = { squat: 'cucanj', bench: 'potisak', deadlift: 'mrtvo', total: 'total' }
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z]/g, '')
const days = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000

async function get<T>(path: string, init: RequestInit, ms: number): Promise<T | null> {
  const res = await fetch(API + path, { ...init, signal: AbortSignal.timeout(ms), headers: { accept: 'application/json', 'user-agent': 'lwlup-coaching (rekordi liftera)' } })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`HPLS ${path}: HTTP ${res.status}`)
  return (await res.json()) as T
}

export async function fetchHplsRecords(name: string, init: RequestInit = { cache: 'no-store' }, ms = 8000): Promise<NationalRecord[]> {
  const slug = lifterSlug(name)
  if (!slug) return []
  const a = await get<HplsAthlete>(`/athletes/${slug}`, init, ms)
  // isti slug može imati druga osoba sličnog imena
  if (!a || fold(a.name ?? '') !== fold(name)) return []
  const results = a.results ?? []
  const out: NationalRecord[] = []

  // nekadašnji rekordi dolaze s popisom dobnih kategorija i disciplina: jedan red po kategoriji
  for (const r of a.former_records ?? []) {
    if (!LIFT[r.lift]) continue
    for (const age of r.ages ?? []) for (const event of r.events ?? []) out.push({
      date: r.date, meet: r.competition?.name ?? '', weightClass: r.weight_class, lift: LIFT[r.lift], kg: r.kg,
      age, event, equipped: r.equipment !== 'classic', standing: false,
    })
  }
  // aktualni nemaju natjecanje: to je nastup koji ga ima u national_records (ili najbliži po datumu)
  for (const r of a.records ?? []) {
    const lift = LIFT[r.lift]
    if (!lift) continue
    const set = results.filter(x => x.weight_class === r.weight_class && days(x.competition.start_date, r.date) <= 14)
    const at = set.find(x => x.national_records?.some(n => LIFT[n.lift] === lift && n.age === r.age && n.event === r.event))
      ?? set.sort((x, y) => days(x.competition.start_date, r.date) - days(y.competition.start_date, r.date))[0]
    out.push({
      date: at?.competition.start_date ?? r.date, meet: at?.competition.name ?? '', weightClass: r.weight_class, lift, kg: r.kg,
      age: r.age, event: r.event, equipped: r.equipment !== 'classic', standing: true,
    })
  }

  // prethodni rekord: sljedeći stariji u slijedu rekorda iste kategorije (povijest postoji samo za klasični)
  const keys = [...new Set(out.filter(r => !r.equipped).map(r => `${r.age}|${r.event}`))]
  const hist = new Map(await Promise.all(keys.map(async k => {
    const [age, event] = k.split('|')
    const h = await get<History>(`/records/history?sex=${a.sex}&equipment=classic&age=${age}&event=${event}`, init, ms)
      .catch(err => { console.error('lifter: HPLS povijest', k, err); return null })
    return [k, h] as const
  })))
  const me = fold(a.name)
  for (const r of out) {
    const cell = hist.get(`${r.age}|${r.event}`)?.cells?.find(c => c.weight_class === r.weightClass && c.lift === HPLS_LIFT[r.lift])
    if (!cell) continue
    const chain = [...cell.history].sort((x, y) => y.date.localeCompare(x.date) || y.kg - x.kg)
    const i = chain.findIndex(x => fold(x.name) === me && Math.abs(x.kg - r.kg) < 0.01)
    // povijest ne sadrži aktualni rekord: njegov prethodnik je najnoviji stariji zapis
    const p = i >= 0 ? chain[i + 1] : r.standing ? chain.find(x => x.date <= r.date && x.kg < r.kg) : undefined
    if (i < 0 && !r.standing) continue
    r.prev = p ? { kg: p.kg, name: p.name, date: p.date } : null
  }

  const AGE = ['mladi-juniori', 'juniori', 'seniori']
  return out.sort((x, y) => y.date.localeCompare(x.date) || LIFTS_ORDER.indexOf(x.lift) - LIFTS_ORDER.indexOf(y.lift)
    || AGE.indexOf(x.age) - AGE.indexOf(y.age) || x.event.localeCompare(y.event))
}
const LIFTS_ORDER: RecordLift[] = ['squat', 'bench', 'deadlift', 'total']
