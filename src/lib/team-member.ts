// Oblik člana tima, zajednički za server (public-data) i preglednik (uređivanje na /team).
// Bez Supabase importa, da klijentski bundle ostane lagan.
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

/** Adresa profila: "Tara Petrović" → /team/tara-petrovic. */
export const lifterSlug = (name: string) =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export function glpTier(glp: number): { label: string; color: string } {
  if (glp >= 115) return { label: 'MONSTER',      color: '#ff4444' }
  if (glp >= 100) return { label: 'ELITE',         color: '#c0a060' }
  if (glp >= 90)  return { label: 'PROFESSIONAL',  color: '#8888ff' }
  if (glp >= 80)  return { label: 'ADVANCED',      color: '#44cc88' }
  if (glp >= 70)  return { label: 'INTERMEDIATE',  color: '#aaaaaa' }
  return                  { label: 'BEGINNER',      color: 'rgba(255,255,255,0.55)' }
}
