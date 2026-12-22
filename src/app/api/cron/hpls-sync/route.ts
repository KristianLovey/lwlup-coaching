import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import { fetchHpls, planHplsSync, type ExistingComp } from '@/lib/hpls'

/**
 * Tjedni sync kalendara HPLS-a u tablicu competitions (pravila u src/lib/hpls.ts).
 * Pokreće ga Vercel Cron (vercel.json); Vercel šalje `Authorization: Bearer $CRON_SECRET`.
 * Ručno: curl -H "Authorization: Bearer $CRON_SECRET" https://<domena>/api/cron/hpls-sync?dry=1
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 30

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

  let hr, en
  try {
    ;[hr, en] = await Promise.all([fetchHpls('hr', AbortSignal.timeout(10_000)), fetchHpls('en', AbortSignal.timeout(10_000))])
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 })
  }
  if (!hr.length) return NextResponse.json({ error: 'HPLS je vratio praznu listu' }, { status: 502 })

  const { data, error } = await admin.from('competitions').select('id, name, date, location, status')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const today = new Date().toISOString().slice(0, 10)
  const plan = planHplsSync(hr, en, (data ?? []) as ExistingComp[], today)

  const failed: string[] = []
  if (!dry) {
    if (plan.insert.length) {
      const { error: iErr } = await admin.from('competitions').insert(plan.insert.map(({ hpls: _id, ...row }) => row))
      if (iErr) failed.push(`dodavanje: ${iErr.message}`)
    }
    for (const u of plan.update) {
      const { error: uErr } = await admin.from('competitions').update({ ...u.set, updated_at: new Date().toISOString() }).eq('id', u.id)
      if (uErr) failed.push(`${u.name}: ${uErr.message}`)
    }
    if (plan.insert.length || plan.update.length) revalidatePath('/competitions')
  }

  return NextResponse.json({
    dry,
    inserted: plan.insert.map(c => `${c.date} · ${c.name}`),
    updated: plan.update.map(u => ({ name: u.name, ...u.set })),
    waiting: plan.waiting,
    matched: plan.matched.length,
    failed,
  }, { status: failed.length ? 500 : 200 })
}
