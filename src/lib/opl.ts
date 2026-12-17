/**
 * OpenPowerlifting → lwlup_members.
 *
 * Podaci: https://www.openpowerlifting.org (public domain). Za svakog člana
 * dohvaća se CSV njegovih nastupa (/api/liftercsv/<username>), isti onaj koji
 * nudi gumb "Download CSV" na stranici liftera.
 *
 * Pravila (namjerno konzervativna, da sync nikad ne pokvari ručno upisane podatke):
 * - username se izvodi iz imena (bez dijakritika, razmaka i crtica); iznimke idu u OPL_USERNAME
 * - redak se uzima samo ako ime iz CSV-a odgovara članu i lifter je iz Hrvatske
 *   (zaštita od imenjaka)
 * - samo Raw (classic) nastupi, bez diskvalifikacija
 * - osobni rekordi po liftu (kao što su ih treneri i upisivali): čučanj i mrtvo iz SBD
 *   nastupa, bench i iz samostalnih bench natjecanja; total i GL su najbolji SBD
 * - kategorija je s posljednjeg SBD nastupa
 * - član bez nastupa na OPL-u ostaje kakav jest
 */

/** Iznimke: ime člana → OPL username (npr. kad OPL ima imenjaka pa doda broj: "ivanhorvat1"). */
export const OPL_USERNAME: Record<string, string> = {}

const CRO_FEDS = new Set(['HPLS', 'HPLS-UA', 'HPO', 'GPA-CRO', 'GPC-CRO', 'WRPF-CRO', 'WUAP-CRO', 'Croatia-UA'])

const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

export const oplUsername = (name: string) => OPL_USERNAME[name] ?? fold(name).replace(/[^a-z0-9]/g, '')

export type OplBest = {
  username: string
  squat: number; bench: number; deadlift: number; total: number; glp: number
  category: string
  /** nastup s najboljim totalom */
  meet: { name: string; date: string; federation: string }
  lastMeetDate: string
}

/** Minimalni CSV parser (navodnici, zarezi u poljima). */
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false }
      else cell += ch
    } else if (ch === '"') q = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some(c => c !== '')) rows.push(row)
      row = []
    } else cell += ch
  }
  row.push(cell)
  if (row.some(c => c !== '')) rows.push(row)
  const [head, ...body] = rows
  if (!head) return []
  return body.map(r => Object.fromEntries(head.map((h, k) => [h, r[k] ?? ''])))
}

const num = (s: string | undefined) => { const n = parseFloat(s ?? ''); return Number.isFinite(n) ? n : 0 }

/** Kategorija u obliku koji koristi stranica Tim: "M-93", "F-84+". */
const categoryOf = (sex: string, wc: string) => (wc ? `${sex === 'F' ? 'F' : 'M'}-${wc}` : '')

export type OplRow = Record<string, string>

/**
 * Svi nastupi člana na OPL-u (samo njegovi retci, samo hrvatski lifter). null = nema ga na OPL-u.
 * Sync uvijek traži svježe podatke; keširane stranice (profil liftera) šalju `{ next: { revalidate } }`,
 * jer `no-store` stranicu čini dinamičnom.
 */
export async function fetchOplLifter(name: string, signal?: AbortSignal, init: RequestInit = { cache: 'no-store' }): Promise<{ username: string; rows: OplRow[] } | null> {
  const username = oplUsername(name)
  if (!username) return null
  const res = await fetch(`https://www.openpowerlifting.org/api/liftercsv/${username}`, { ...init, signal })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`OPL ${username}: HTTP ${res.status}`)
  const text = await res.text()
  if (!text.startsWith('Name,')) return null // nepostojeći lifter vraća HTML ili prazno

  const want = fold(name).replace(/[^a-z]/g, '')
  const rows = parseCsv(text).filter(r =>
    fold(r.Name.replace(/#\d+$/, '')).replace(/[^a-z]/g, '') === want &&
    (r.Country === 'Croatia' || CRO_FEDS.has(r.Federation)))
  return rows.length ? { username, rows } : null
}

const valid = (r: OplRow) => num(r.TotalKg) > 0 && !/^(DQ|DD|NS|G)$/.test(r.Place)

export function bestFromRows(username: string, all: OplRow[]): OplBest | null {
  const mine = all.filter(r => r.Equipment === 'Raw' && valid(r))
  const rows = mine.filter(r => r.Event === 'SBD')
  if (!rows.length) return null

  const max = (rs: OplRow[], k: string) => Math.max(0, ...rs.map(r => num(r[k])))
  const best = rows.reduce((a, b) => (num(b.TotalKg) > num(a.TotalKg) ? b : a))
  const last = rows.reduce((a, b) => (b.Date > a.Date ? b : a))
  return {
    username,
    squat: max(rows, 'Best3SquatKg'),
    bench: max(mine.filter(r => r.Event === 'SBD' || r.Event === 'B'), 'Best3BenchKg'),
    deadlift: max(rows, 'Best3DeadliftKg'),
    total: num(best.TotalKg), glp: max(rows, 'Goodlift'),
    category: categoryOf(last.Sex, last.WeightClassKg),
    meet: { name: best.MeetName, date: best.Date, federation: best.Federation },
    lastMeetDate: last.Date,
  }
}

export async function fetchOplBest(name: string, signal?: AbortSignal): Promise<OplBest | null> {
  const l = await fetchOplLifter(name, signal)
  return l && bestFromRows(l.username, l.rows)
}

/* ── Natjecanja ─────────────────────────────────────────────────────
 * OPL nastup → natjecanje iz tablice competitions: datum unutar ±3 dana i
 * slično ime (riječi bez rednih brojeva, godina i veznika). Ne stvaraju se nova
 * natjecanja; nepovezani nastupi samo se prijave. */

export type Comp = { id: string; name: string; date: string }

const STOP = new Set(['u', 'i', 'za', 'and', 'the', 'of', 'in', 'na', 'powerliftingu', 'powerlifting'])
const words = (s: string) => new Set(fold(s).replace(/&/g, ' ').split(/[^a-z0-9]+/)
  .filter(w => w && !/^\d+$/.test(w) && !STOP.has(w)))
const dayDiff = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000

export function matchCompetition(row: OplRow, comps: Comp[]): Comp | null {
  const w = words(row.MeetName)
  let best: Comp | null = null, score = 0
  for (const c of comps) {
    if (dayDiff(c.date, row.Date) > 3) continue
    const cw = words(c.name)
    const inter = [...w].filter(x => cw.has(x)).length
    const sc = inter / Math.max(1, Math.min(w.size, cw.size)) // koliko kraćeg imena se poklapa
    if (sc > score) { score = sc; best = c }
  }
  return score >= 0.6 ? best : null
}

/** Rezultat jednog člana na jednom natjecanju (iz retka ili više redaka istog nastupa). */
export type MeetResult = {
  squat: number | null; bench: number | null; deadlift: number | null; total: number | null
  place: number | null; notes: string
}

/** Iz više redaka istog nastupa (npr. SBD i samostalni bench) bira se SBD. */
export function meetResult(rows: OplRow[]): MeetResult {
  const r = rows.find(x => x.Event === 'SBD') ?? rows[0]
  const v = (k: string) => (num(r[k]) > 0 ? num(r[k]) : null)
  const place = /^\d+$/.test(r.Place) ? Number(r.Place) : null
  const ev = r.Event === 'B' ? 'Bench press' : r.Event === 'D' ? 'Deadlift' : r.Event === 'SBD' ? '' : r.Event
  const notes = [ev, r.Division, r.WeightClassKg && `${r.WeightClassKg} kg`, place === null && r.Place].filter(Boolean).join(' · ')
  return {
    squat: v('Best3SquatKg'), bench: v('Best3BenchKg'), deadlift: v('Best3DeadliftKg'),
    total: valid(r) ? num(r.TotalKg) : null, place, notes,
  }
}

/** Linkovi na natjecanja sa stranice liftera: ime natjecanja → https://www.openpowerlifting.org/m/... */
export async function fetchOplMeetLinks(username: string, signal?: AbortSignal): Promise<Record<string, string>> {
  const res = await fetch(`https://www.openpowerlifting.org/u/${username}`, { signal, cache: 'no-store' })
  if (!res.ok) return {}
  const html = await res.text()
  const out: Record<string, string> = {}
  const unesc = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  for (const m of html.matchAll(/href="(\/m\/[^"#]+)[^"]*">([^<]+)</g)) out[unesc(m[2]).trim()] = `https://www.openpowerlifting.org${m[1]}`
  return out
}
