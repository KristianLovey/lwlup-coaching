/**
 * Kalendar HPLS-a (Hrvatski powerlifting savez) → tablica competitions.
 *
 * Izvor: javni JSON koji koristi www.hpls-powerlifting.hr (/api/competitions?lang=hr|en),
 * ista lista kao stranica "Natjecanja". Sync jednom tjedno (Vercel Cron, /api/cron/hpls-sync).
 *
 * Pravila (konzervativna, ručno upisana natjecanja se ne kvare):
 * - novo natjecanje se dodaje samo ako je buduće i ima točan datum (HPLS ponekad zna samo
 *   mjesec: takvo čeka dok ne objave datum)
 * - postojeće natjecanje se prepoznaje po datumu (±3 dana) i sličnom imenu (hrvatsko ili
 *   englesko), ili po istom imenu kad je HPLS pomaknuo datum
 * - domaća natjecanja dobiju hrvatsko ime, međunarodna englesko (kao dosad, i lakše se
 *   povežu s OpenPowerliftingom)
 * - postojećem najavljenom natjecanju sync mijenja samo datum (kad ga HPLS pomakne), prazno
 *   mjesto i status "completed" kad je prošlo; opis i ime ostaju trenerovi
 *
 * Bez importa: testovi (tests/hpls.test.mjs) učitavaju datoteku izravno.
 */

export const HPLS_API = 'https://www.hpls-powerlifting.hr/api/competitions'

export type HplsComp = {
  id: string
  name: string
  slug?: string
  start_date: string
  end_date: string | null
  /** HPLS zna samo mjesec (start_date je prvi dan mjeseca) */
  month_only: boolean
  /** 'domace' | 'medunarodno' */
  scope: string
  city: string | null
  country: string | null
  venue: string | null
  disciplines: string | null
  event_url: string | null
}

export type ExistingComp = { id: string; name: string; date: string; location: string | null; status: string }

export type NewComp = { name: string; date: string; location: string | null; status: 'announced'; description: string }

export type SyncPlan = {
  insert: (NewComp & { hpls: string })[]
  update: { id: string; name: string; set: { date?: string; location?: string; status?: 'completed' } }[]
  /** HPLS natjecanje → postojeći redak */
  matched: { hpls: string; id: string; name: string }[]
  /** buduća natjecanja bez točnog datuma */
  waiting: string[]
}

export async function fetchHpls(lang: 'hr' | 'en', signal?: AbortSignal): Promise<HplsComp[]> {
  const res = await fetch(`${HPLS_API}?lang=${lang}`, {
    signal, cache: 'no-store', headers: { accept: 'application/json', 'user-agent': 'lwlup-coaching (kalendar natjecanja)' },
  })
  if (!res.ok) throw new Error(`HPLS ${lang}: HTTP ${res.status}`)
  const data: unknown = await res.json()
  if (!Array.isArray(data)) throw new Error(`HPLS ${lang}: neočekivan odgovor`)
  return data.filter((c): c is HplsComp => !!c && typeof c.id === 'string' && typeof c.name === 'string' && /^\d{4}-\d{2}-\d{2}/.test(c.start_date ?? ''))
    .map(c => ({ ...c, start_date: c.start_date.slice(0, 10), end_date: c.end_date ? c.end_date.slice(0, 10) : null }))
}

// ── imena i datumi ────────────────────────────────────────────────

const fold = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
const STOP = new Set(['u', 'i', 'za', 'and', 'the', 'of', 'in', 'na', 'powerliftingu', 'powerlifting', 'th', 'st', 'nd', 'rd'])
const words = (s: string) => new Set(fold(s).replace(/&/g, ' ').split(/[^a-z0-9]+/)
  .filter(w => w && !/^\d+$/.test(w) && !STOP.has(w)))
const plain = (s: string) => fold(s).replace(/[^a-z0-9]+/g, ' ').trim()
const dayDiff = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000

/** Koliko riječi kraćeg imena ima i drugo ime (0–1). */
export function nameScore(a: string, b: string): number {
  const wa = words(a), wb = words(b)
  const inter = [...wa].filter(x => wb.has(x)).length
  return inter / Math.max(1, Math.min(wa.size, wb.size))
}

/** 2027-02-27 → "27. 2. 2027." */
const hrDate = (iso: string, year = true) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d}. ${m}.${year ? ` ${y}.` : ''}`
}

function dateText(start: string, end: string | null): string {
  if (!end || end === start) return `Održava se ${hrDate(start)}`
  const [ys, ms] = start.split('-')
  const [ye, me] = end.split('-')
  if (ys === ye && ms === me) return `Traje od ${Number(start.slice(8))}. do ${hrDate(end)}`
  if (ys === ye) return `Traje od ${hrDate(start, false)} do ${hrDate(end)}`
  return `Traje od ${hrDate(start)} do ${hrDate(end)}`
}

const orgOf = (c: HplsComp): string => {
  if (c.scope === 'domace') return 'HPLS'
  const u = c.event_url ?? ''
  if (u.includes('europowerlifting')) return 'EPF'
  if (u.includes('powerlifting.sport')) return 'IPF'
  return ''
}

/** Redak tablice competitions za HPLS natjecanje (hr: hrvatski zapis, en: engleski, ako postoji). */
export function toCompetition(hr: HplsComp, en?: HplsComp): NewComp {
  const domestic = hr.scope === 'domace'
  const country = hr.country ?? (domestic ? 'Hrvatska' : null)
  const place = [hr.city, country].filter(Boolean).join(', ')
  const org = orgOf(hr)
  const description = [
    org ? `${hr.name.trim()} - ${org}` : hr.name.trim(),
    hr.disciplines?.trim(),
    hr.venue?.trim(),
    dateText(hr.start_date, hr.end_date),
  ].filter(Boolean).join('. ').replace(/\.?$/, '.')
  return {
    name: (domestic ? hr.name : en?.name ?? hr.name).trim(),
    date: hr.start_date,
    location: place || null,
    status: 'announced',
    description,
  }
}

// ── plan synca ────────────────────────────────────────────────────

/**
 * Što napraviti s tablicom competitions: koja natjecanja dodati, koja ažurirati.
 * `hr` i `en` su ista lista na dva jezika (par po id-u); today je YYYY-MM-DD.
 */
export function planHplsSync(hr: HplsComp[], en: HplsComp[], existing: ExistingComp[], today: string): SyncPlan {
  const enById = new Map(en.map(c => [c.id, c]))
  const used = new Set<string>()
  const plan: SyncPlan = { insert: [], update: [], matched: [], waiting: [] }

  for (const c of [...hr].sort((a, b) => a.start_date.localeCompare(b.start_date))) {
    const e = enById.get(c.id)
    const names = [c.name, e?.name].filter((n): n is string => !!n)
    const end = c.end_date ?? c.start_date
    const free = existing.filter(x => !used.has(x.id))
    // isto ime (HPLS je pomaknuo datum) ili blizak datum i slično ime
    const sameName = free.find(x => names.some(n => plain(n) === plain(x.name)) && dayDiff(x.date, c.start_date) <= 180)
    let best: ExistingComp | null = sameName ?? null
    if (!best && !c.month_only) {
      let score = 0
      for (const x of free) {
        if (dayDiff(x.date, c.start_date) > 3) continue
        const sc = Math.max(...names.map(n => nameScore(n, x.name)))
        if (sc > score) { score = sc; best = x }
      }
      if (score < 0.6) best = null
    }

    if (best) {
      used.add(best.id)
      plan.matched.push({ hpls: c.name, id: best.id, name: best.name })
      if (best.status !== 'announced') continue
      const set: SyncPlan['update'][number]['set'] = {}
      if (end < today) set.status = 'completed'
      else if (sameName && !c.month_only && best.date !== c.start_date) set.date = c.start_date
      const row = toCompetition(c, e)
      if (!best.location && row.location) set.location = row.location
      if (Object.keys(set).length) plan.update.push({ id: best.id, name: best.name, set })
      continue
    }
    if (c.start_date < today) continue
    if (c.month_only) { plan.waiting.push(c.name); continue }
    plan.insert.push({ ...toCompetition(c, e), hpls: c.id })
  }
  return plan
}
