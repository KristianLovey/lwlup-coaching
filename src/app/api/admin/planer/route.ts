import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

/**
 * Walterov planer: spremanje bloka i kopija bloka.
 *
 *   action 'save' — mijenja samo poslane vježbe (red + serije), briše uklonjene,
 *                   sprema bilješke tjedana, naziv bloka i postavke (blocks.planner).
 *                   Započeti treninzi (trening završen ili ijedna serija odrađena)
 *                   se ne diraju; provjera je ovdje, nad svježim stanjem iz baze.
 *   action 'copy' — kopija cijelog bloka: tjedni, dani, vježbe, serije (bez
 *                   odrađenog) i postavke. Izvornik ostaje kakav jest.
 *
 * Service role jer piše po cijelom bloku liftera — zato je provjera role ovdje
 * jedina zaštita (trener smije samo svoje liftere).
 */

const adminClient = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
)

const MAX_SETS = 20

type Log = { set_number: number; weight_kg: number | null; reps: string | null; rpe: number | null; is_top_set: boolean }
type Upsert = {
  uid: string
  weId: string | null
  workoutId: string
  exerciseId: string | null
  create: { name: string; category: string } | null
  fields: Record<string, unknown> & { planned_sets: number; exercise_order: number }
  logs: Log[]
}

const FIELD_KEYS = ['exercise_order', 'planned_sets', 'planned_reps', 'planned_weight_kg', 'planned_rpe', 'target_rpe', 'set_plan'] as const
const missingPlanner = (msg?: string) => !!msg && /planner/.test(msg)

async function authorize(req: NextRequest, athleteOfBlock: (id: string) => Promise<string | null>, blockId: string) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return { error: 'Unauthorized', status: 401 } as const
  const { data: { user }, error } = await adminClient.auth.getUser(token)
  if (error || !user) return { error: 'Unauthorized', status: 401 } as const
  const { data: profile } = await adminClient.from('lifters').select('role').eq('id', user.id).single()
  if (profile?.role !== 'admin' && profile?.role !== 'trener') return { error: 'Forbidden', status: 403 } as const
  const athleteId = await athleteOfBlock(blockId)
  if (!athleteId) return { error: 'Blok ne postoji', status: 404 } as const
  if (profile.role === 'trener') {
    const { data: assigned } = await adminClient.from('coach_assignments')
      .select('lifter_id').eq('coach_id', user.id).eq('lifter_id', athleteId).maybeSingle()
    if (!assigned) return { error: 'Taj lifter nije tvoj', status: 403 } as const
  }
  return { athleteId } as const
}

const athleteOfBlock = async (id: string) => {
  const { data } = await adminClient.from('blocks').select('athlete_id').eq('id', id).maybeSingle()
  return (data?.athlete_id as string | undefined) ?? null
}

function upsertError(u: Upsert): string | null {
  if (!u || typeof u.workoutId !== 'string') return 'vježba bez dana'
  if (!u.exerciseId && !(u.create?.name && u.create?.category)) return 'vježba bez naziva'
  if (!Array.isArray(u.logs) || u.logs.length < 1 || u.logs.length > MAX_SETS) return `1–${MAX_SETS} serija`
  if (u.fields?.planned_sets !== u.logs.length) return 'broj serija se ne slaže'
  if (u.logs.some((l, i) => l.set_number !== i + 1)) return 'serije nisu redom'
  return null
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    if (body?.action === 'copy') return copyBlock(req, body)
    if (body?.action === 'save') return saveBlock(req, body)
    return NextResponse.json({ error: 'Nepoznata radnja' }, { status: 400 })
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 })
  }
}

async function saveBlock(req: NextRequest, body: any) {
  const { blockId, name, planner, weeks = [], upserts = [], deletes = [] } = body as {
    blockId?: string; name?: string | null; planner?: unknown; weeks?: { id: string; notes: string }[]; upserts?: Upsert[]; deletes?: string[]
  }
  if (!blockId) return NextResponse.json({ error: 'Nedostaje blok' }, { status: 400 })
  const auth = await authorize(req, athleteOfBlock, blockId)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })
  const athleteId = auth.athleteId

  for (const u of upserts) {
    const msg = upsertError(u)
    if (msg) return NextResponse.json({ error: `Plan nije potpun: ${msg}` }, { status: 400 })
  }

  // svježe stanje bloka: koji dani i vježbe pripadaju bloku i što je započeto
  const { data: weekRows, error: wErr } = await adminClient.from('weeks')
    .select('id, workouts(id, completed, workout_exercises(id, completed, set_logs(set_number, completed)))')
    .eq('block_id', blockId)
  if (wErr) return NextResponse.json({ error: wErr.message }, { status: 500 })
  const weekIds = new Set<string>()
  const workouts = new Map<string, { done: boolean }>()
  const exercises = new Map<string, { workoutId: string; started: boolean; sets: number }>()
  for (const w of (weekRows ?? []) as any[]) {
    weekIds.add(w.id)
    for (const wo of w.workouts ?? []) {
      workouts.set(wo.id, { done: !!wo.completed })
      for (const we of wo.workout_exercises ?? []) {
        const logs = (we.set_logs ?? []) as any[]
        exercises.set(we.id, {
          workoutId: wo.id,
          started: !!wo.completed || !!we.completed || logs.some(l => l.completed),
          sets: logs.reduce((m, l) => Math.max(m, Number(l.set_number) || 0), 0),
        })
      }
    }
  }

  const skipped: string[] = []
  const failed: string[] = []

  // nove vježbe iz kataloga: jednom po nazivu i kategoriji
  const created = new Map<string, string>()
  for (const u of upserts) {
    if (u.exerciseId || !u.create) continue
    const key = `${u.create.name}\u0000${u.create.category}`
    if (created.has(key)) continue
    const { data: found } = await adminClient.from('exercises').select('id').eq('name', u.create.name).eq('category', u.create.category).limit(1)
    if (found?.[0]?.id) { created.set(key, found[0].id); continue }
    const { data: ins, error } = await adminClient.from('exercises').insert({ name: u.create.name, category: u.create.category }).select('id').single()
    if (error || !ins) return NextResponse.json({ error: `Vježba ${u.create.name}: ${error?.message ?? 'nije dodana'}` }, { status: 500 })
    created.set(key, ins.id)
  }

  const ids: Record<string, string> = {}
  await Promise.all(upserts.map(async (u): Promise<void> => {
    const wo = workouts.get(u.workoutId)
    if (!wo) { failed.push('dan nije u ovom bloku'); return }
    if (wo.done) { skipped.push('završen trening'); return }
    const exerciseId = u.exerciseId ?? created.get(`${u.create!.name}\u0000${u.create!.category}`)!
    const fields: Record<string, unknown> = { exercise_id: exerciseId }
    for (const k of FIELD_KEYS) fields[k] = (u.fields as any)[k] ?? null

    let rowId: string
    if (u.weId) {
      const cur = exercises.get(u.weId)
      if (!cur) { failed.push('vježba nije u ovom bloku'); return }
      if (cur.started) { skipped.push('započeta vježba'); return }
      // vježba se smije premjestiti samo unutar bloka
      const { error } = await adminClient.from('workout_exercises').update({ ...fields, workout_id: u.workoutId }).eq('id', u.weId)
      if (error) { failed.push(error.message); return }
      rowId = u.weId
    } else {
      const { data, error } = await adminClient.from('workout_exercises')
        .insert({ ...fields, workout_id: u.workoutId, completed: false }).select('id').single()
      if (error || !data) { failed.push(error?.message ?? 'vježba nije dodana'); return }
      rowId = data.id
    }
    ids[u.uid] = rowId

    const { error: lErr } = await adminClient.from('set_logs').upsert(
      u.logs.map(l => ({ workout_exercise_id: rowId, athlete_id: athleteId, set_number: l.set_number, weight_kg: l.weight_kg, reps: l.reps, rpe: l.rpe, is_top_set: l.is_top_set })),
      { onConflict: 'workout_exercise_id,set_number' },
    )
    if (lErr) { failed.push(`serije: ${lErr.message}`); return }
    const before = u.weId ? exercises.get(u.weId)?.sets ?? 0 : 0
    if (before > u.logs.length) {
      const { error: dErr } = await adminClient.from('set_logs').delete()
        .eq('workout_exercise_id', rowId).gt('set_number', u.logs.length).or('completed.is.null,completed.eq.false')
      if (dErr) failed.push(`višak serija: ${dErr.message}`)
    }
  }))

  for (const id of deletes) {
    const cur = exercises.get(id)
    if (!cur) continue
    if (cur.started) { skipped.push('započeta vježba se ne briše'); continue }
    const { error: lErr } = await adminClient.from('set_logs').delete().eq('workout_exercise_id', id)
    if (lErr) { failed.push(lErr.message); continue }
    const { error } = await adminClient.from('workout_exercises').delete().eq('id', id)
    if (error) failed.push(error.message)
  }

  for (const w of weeks) {
    if (!weekIds.has(w.id)) continue
    const { error } = await adminClient.from('weeks').update({ notes: w.notes?.trim() ? w.notes : null }).eq('id', w.id)
    if (error) failed.push(`bilješka tjedna: ${error.message}`)
  }

  let plannerSaved = true
  const blockFields: Record<string, unknown> = {}
  if (typeof name === 'string' && name.trim()) blockFields.name = name.trim().slice(0, 120)
  if (planner) blockFields.planner = planner
  if (Object.keys(blockFields).length) {
    let { error } = await adminClient.from('blocks').update(blockFields).eq('id', blockId)
    if (error && planner && missingPlanner(error.message)) {
      plannerSaved = false
      delete blockFields.planner
      error = Object.keys(blockFields).length ? (await adminClient.from('blocks').update(blockFields).eq('id', blockId)).error : null
    }
    if (error) failed.push(`blok: ${error.message}`)
  }

  const data = { ids, skipped, plannerSaved }
  if (failed.length) return NextResponse.json({ error: `Dio spremanja nije prošao (${failed.length}): ${failed[0]}`, data }, { status: 500 })
  return NextResponse.json({ data })
}

async function copyBlock(req: NextRequest, body: any) {
  const { sourceBlockId, name } = body as { sourceBlockId?: string; name?: string }
  if (!sourceBlockId || !name?.trim()) return NextResponse.json({ error: 'Nedostaje blok ili naziv' }, { status: 400 })
  const auth = await authorize(req, athleteOfBlock, sourceBlockId)
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status })

  const sel = (planner: boolean) => `id, athlete_id, start_date, end_date, goal, notes, ${planner ? 'planner, ' : ''}`
    + 'weeks(week_number, start_date, end_date, notes, workouts(day_name, workout_date, notes, '
    + 'workout_exercises(exercise_id, exercise_order, planned_sets, planned_reps, planned_weight_kg, planned_rpe, planned_tempo, planned_rest_seconds, target_rpe, coach_note, set_plan, '
    + 'set_logs(set_number, weight_kg, reps, rpe, is_top_set))))'
  let withPlanner = true
  let res = await adminClient.from('blocks').select(sel(true)).eq('id', sourceBlockId).single()
  if (res.error && missingPlanner(res.error.message)) {
    withPlanner = false
    res = await adminClient.from('blocks').select(sel(false)).eq('id', sourceBlockId).single()
  }
  const src: any = res.data
  if (res.error || !src) return NextResponse.json({ error: res.error?.message ?? 'Blok nije pronađen' }, { status: 404 })

  const { data: nb, error: nbErr } = await adminClient.from('blocks').insert({
    athlete_id: src.athlete_id, name: name.trim().slice(0, 120), start_date: src.start_date, end_date: src.end_date,
    status: 'planned', goal: src.goal, notes: src.notes ?? null, ...(withPlanner ? { planner: src.planner ?? null } : {}),
  }).select('id').single()
  if (nbErr || !nb) return NextResponse.json({ error: nbErr?.message ?? 'Blok nije kopiran' }, { status: 500 })

  const failed: string[] = []
  for (const wk of (src.weeks ?? []) as any[]) {
    const { data: nw, error: wErr } = await adminClient.from('weeks').insert({
      block_id: nb.id, week_number: wk.week_number, start_date: wk.start_date, end_date: wk.end_date, notes: wk.notes ?? null,
    }).select('id').single()
    if (wErr || !nw) { failed.push(wErr?.message ?? 'tjedan'); continue }
    for (const wo of (wk.workouts ?? []) as any[]) {
      const { data: nwo, error: woErr } = await adminClient.from('workouts').insert({
        week_id: nw.id, athlete_id: src.athlete_id, day_name: wo.day_name, workout_date: wo.workout_date, completed: false, notes: wo.notes ?? null,
      }).select('id').single()
      if (woErr || !nwo) { failed.push(woErr?.message ?? 'dan'); continue }
      for (const ex of (wo.workout_exercises ?? []) as any[]) {
        const { set_logs: logs, ...fields } = ex
        const { data: ne, error: eErr } = await adminClient.from('workout_exercises')
          .insert({ ...fields, workout_id: nwo.id, completed: false }).select('id').single()
        if (eErr || !ne) { failed.push(eErr?.message ?? 'vježba'); continue }
        if (Array.isArray(logs) && logs.length) {
          const { error: lErr } = await adminClient.from('set_logs').insert(logs.map((l: any) => ({
            workout_exercise_id: ne.id, athlete_id: src.athlete_id, set_number: l.set_number,
            weight_kg: l.weight_kg, reps: l.reps, rpe: l.rpe, is_top_set: l.is_top_set, completed: false,
          })))
          if (lErr) failed.push(lErr.message)
        }
      }
    }
  }
  if (failed.length) return NextResponse.json({ error: `Kopija nije potpuna (${failed.length}): ${failed[0]}`, data: { id: nb.id } }, { status: 500 })
  return NextResponse.json({ data: { id: nb.id } })
}
