import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import { PUBLIC_PATHS } from '@/lib/public-data'
import { fetchOplLifter, bestFromRows, matchCompetition, meetResult, fetchOplMeetLinks, type Comp, type OplRow } from '@/lib/opl'

/**
 * Dnevni sync rezultata s OpenPowerliftinga u lwlup_members (stranica Tim, treneri, rekordi).
 * Pokreće ga Vercel Cron (vercel.json); Vercel šalje `Authorization: Bearer $CRON_SECRET`.
 * Ručno: curl -H "Authorization: Bearer $CRON_SECRET" https://<domena>/api/cron/opl-sync?dry=1
 *
 * Uz to se svaki nastup člana poveže s natjecanjem iz tablice competitions (isti datum ±3 dana,
 * slično ime) i rezultat se upiše u competition_athletes; natjecanje dobije link na OPL i
 * status "completed". Nova natjecanja se ne stvaraju: nepovezani nastupi vraćaju se u `unmatched`.
 *
 * Brojke se samo podižu (osobni rekordi ne padaju): ako je trener ručno upisao rezultat
 * s natjecanja koje OPL još nije unio, sync ga ne briše. Kategorija prati posljednji nastup.
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 60

type Row = { id: string; name: string; category: string | null; squat: number | null; bench: number | null; deadlift: number | null; total: number | null; glp: number | null }
const LIFTS = ['squat', 'bench', 'deadlift', 'total', 'glp'] as const

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const dry = req.nextUrl.searchParams.get('dry') === '1'
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  )

  const { data, error } = await admin.from('lwlup_members')
    .select('id, name, category, squat, bench, deadlift, total, glp').eq('is_active', true)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const { data: compData, error: cErr } = await admin.from('competitions').select('id, name, date, status, results_url')
  if (cErr) return NextResponse.json({ error: cErr.message }, { status: 500 })
  const comps = (compData ?? []) as (Comp & { status: string; results_url: string | null })[]
  const today = new Date().toISOString().slice(0, 10)

  const changes: { name: string; set: Record<string, unknown> }[] = []
  const missing: string[] = [], failed: string[] = []
  const results: { name: string; competition: string; total: number | null }[] = []
  const unmatched = new Set<string>()
  const compUpdates = new Map<string, Record<string, unknown>>()

  for (const m of (data ?? []) as Row[]) {
    try {
      const l = await fetchOplLifter(m.name, AbortSignal.timeout(8000))
      if (!l) { missing.push(m.name); continue }

      // nastupi → natjecanja
      const byMeet = new Map<string, OplRow[]>()
      for (const r of l.rows) { const k = `${r.Date}|${r.MeetName}`; byMeet.set(k, [...(byMeet.get(k) ?? []), r]) }
      let links: Record<string, string> | null = null
      for (const rows of byMeet.values()) {
        const c = matchCompetition(rows[0], comps)
        if (!c) { if (rows[0].Date >= '2023') unmatched.add(`${rows[0].Date} ${rows[0].MeetName}`); continue }
        const res = meetResult(rows)
        results.push({ name: m.name, competition: c.name, total: res.total })
        const full = comps.find(x => x.id === c.id)!
        const cu: Record<string, unknown> = compUpdates.get(c.id) ?? {}
        if (full.status !== 'completed' && full.date <= today) cu.status = 'completed'
        if (!full.results_url && !cu.results_url) {
          links ??= await fetchOplMeetLinks(l.username, AbortSignal.timeout(8000)).catch(() => ({}))
          if (links[rows[0].MeetName]) cu.results_url = links[rows[0].MeetName]
        }
        if (Object.keys(cu).length) compUpdates.set(c.id, cu)
        if (dry) continue
        const { data: ex } = await admin.from('competition_athletes').select('id, result_notes')
          .eq('competition_id', c.id).eq('athlete_id', m.id).maybeSingle()
        const row = {
          result_squat: res.squat, result_bench: res.bench, result_deadlift: res.deadlift,
          result_total: res.total, result_place: res.place,
          result_notes: ex?.result_notes || res.notes || null,
        }
        const { error: e } = ex
          ? await admin.from('competition_athletes').update(row).eq('id', ex.id)
          : await admin.from('competition_athletes').insert({ competition_id: c.id, athlete_id: m.id, ...row })
        if (e) failed.push(`${m.name} @ ${c.name}: ${e.message}`)
      }

      const b = bestFromRows(l.username, l.rows)
      if (!b) continue
      const set: Record<string, unknown> = {}
      for (const k of LIFTS) if (b[k] > (Number(m[k]) || 0)) set[k] = b[k]
      if (b.category && b.category !== m.category?.replace(/kg$/i, '')) set.category = b.category
      if (Object.keys(set).length) changes.push({ name: m.name, set })
      if (!dry && Object.keys(set).length) {
        const { error: e } = await admin.from('lwlup_members').update({ ...set, updated_at: new Date().toISOString() }).eq('id', m.id)
        if (e) failed.push(`${m.name}: ${e.message}`)
      }
    } catch (e) {
      failed.push(`${m.name}: ${(e as Error).message}`)
    }
    await new Promise(r => setTimeout(r, 250)) // pristojno prema OPL-u
  }

  if (!dry) for (const [id, cu] of compUpdates) {
    const { error: e } = await admin.from('competitions').update({ ...cu, updated_at: new Date().toISOString() }).eq('id', id)
    if (e) failed.push(`competition ${id}: ${e.message}`)
  }

  // Javne stranice su keširane (ISR): novi rezultati vidljivi odmah, ne tek za sat
  if (!dry) {
    for (const path of PUBLIC_PATHS) revalidatePath(path)
    revalidatePath('/team/[slug]', 'page')
  }

  return NextResponse.json({
    dry, updated: changes.length, changes, missing, failed,
    results: results.length, competitionsUpdated: compUpdates.size, unmatched: [...unmatched].sort(),
  })
}
