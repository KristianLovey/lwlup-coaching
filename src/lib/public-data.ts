// Samo za server (page.tsx, rute): klijentske komponente uvoze odavde samo tipove (import type).
import { createPublicClient } from '@/lib/supabase/public'
import { COACHES } from '@/lib/coaching'

/**
 * Javni podaci koje stranice dohvaćaju na serveru (ISR). Upiti su isti kao
 * prije u preglednicima; stranica sada stiže s podacima već u HTML-u.
 * Nakon izmjene podataka cache se osvježava kroz revalidatePath
 * (OPL cron, uređivanje tima), inače najkasnije za PUBLIC_REVALIDATE sekundi.
 */
export const PUBLIC_PATHS = ['/team', '/treneri', '/competitions', '/records'] as const

// ── Tim ────────────────────────────────────────────────────────────
export type AthleteStat = {
  id: string
  name: string
  nickname: string | null
  img: string | null
  category: string
  squat: number
  bench: number
  deadlift: number
  total: number
  glp: number
  highlights: string[] | null
  instagram: string | null
  display_order: number
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toAthleteStat(s: any): AthleteStat {
  return {
    id:            s.id,
    name:          s.name ?? '',
    nickname:      s.nickname ?? null,
    img:           s.img ?? null,
    category:      s.category ?? '',
    squat:         (s.squat    ?? 0) as number,
    bench:         (s.bench    ?? 0) as number,
    deadlift:      (s.deadlift ?? 0) as number,
    total:         (s.total    ?? 0) as number,
    glp:           (s.glp      ?? 0) as number,
    highlights:    s.highlights ?? null,
    instagram:     s.instagram ?? null,
    display_order: s.display_order ?? 99,
  }
}

export const sortAthletes = (list: AthleteStat[]) =>
  list.sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name))

export async function loadTeam(): Promise<AthleteStat[]> {
  const { data, error } = await createPublicClient().from('lwlup_members').select('*').eq('is_active', true)
  if (error) console.error('loadTeam', error)
  return sortAthletes((data ?? []).map(toAthleteStat))
}

// ── Treneri ────────────────────────────────────────────────────────
export type CoachStat = {
  squat: number; bench: number; deadlift: number; total: number; glp: number
  category: string | null; nickname: string | null; instagram: string | null
}

export async function loadCoachStats(): Promise<Record<string, CoachStat>> {
  const { data, error } = await createPublicClient().from('lwlup_members')
    .select('name, nickname, category, squat, bench, deadlift, total, glp, instagram')
    .in('name', COACHES.map(x => x.name))
  if (error) { console.error('loadCoachStats', error); return {} }
  type Row = { name: string; nickname: string | null; category: string | null; instagram: string | null
    squat: number | null; bench: number | null; deadlift: number | null; total: number | null; glp: number | null }
  return Object.fromEntries(((data ?? []) as Row[]).map(m => [m.name, {
    squat: Number(m.squat) || 0, bench: Number(m.bench) || 0, deadlift: Number(m.deadlift) || 0,
    total: Number(m.total) || 0, glp: Number(m.glp) || 0,
    category: m.category || null, nickname: m.nickname || null, instagram: m.instagram || null,
  }]))
}

// ── Rekordi ────────────────────────────────────────────────────────
export async function loadMemberNames(): Promise<string[]> {
  const { data, error } = await createPublicClient().from('lwlup_members').select('name').eq('is_active', true)
  if (error) console.error('loadMemberNames', error)
  return (data ?? []).map((r: { name: string }) => r.name)
}

// ── Natjecanja ─────────────────────────────────────────────────────
export type CompAthlete = {
  id: string
  name: string
  nickname: string | null
  img: string | null
  category: string
  result_squat: number | null
  result_bench: number | null
  result_deadlift: number | null
  result_total: number | null
  result_place: number | null
  result_notes: string | null
}

export type Competition = {
  id: string
  name: string
  date: string
  location: string | null
  status: 'announced' | 'ongoing' | 'completed'
  description: string | null
  results_url: string | null
  athletes?: CompAthlete[]
}

export async function loadCompetitions(): Promise<Competition[]> {
  const supabase = createPublicClient()
  const { data: comps, error } = await supabase.from('competitions').select('*').order('date', { ascending: true })
  if (error) console.error('loadCompetitions', error)
  if (!comps) return []

  // Jedan upit za sve sportaše svih natjecanja (bez N+1)
  const { data: allCa, error: caErr } = await supabase
    .from('competition_athletes')
    .select(`
      competition_id,
      result_squat, result_bench, result_deadlift, result_total, result_place, result_notes,
      athlete:lwlup_members(id, name, nickname, img, category)
    `)
    .in('competition_id', comps.map(c => c.id))
  if (caErr) console.error('loadCompetitions: athletes', caErr)

  const byComp: Record<string, CompAthlete[]> = {}
  for (const row of (allCa ?? [])) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const r = row as any
    if (!r.athlete) continue
    ;(byComp[r.competition_id] ??= []).push({
      id: r.athlete.id, name: r.athlete.name, nickname: r.athlete.nickname,
      img: r.athlete.img, category: r.athlete.category,
      result_squat: r.result_squat, result_bench: r.result_bench,
      result_deadlift: r.result_deadlift, result_total: r.result_total,
      result_place: r.result_place, result_notes: r.result_notes,
    })
  }
  return comps.map(comp => ({ ...comp, athletes: byComp[comp.id] ?? [] })) as Competition[]
}
