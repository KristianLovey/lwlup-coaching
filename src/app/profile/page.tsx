'use client'
import { useState, useEffect, useMemo, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import * as Dialog from '@radix-ui/react-dialog'
import { Plus, Trash2, Loader2, Pencil, Check, X } from 'lucide-react'
import { AppNav, AVATARS, AvatarSvg } from '../training/training-components'
import { ProgressIcon, RecordIcon, RankIcon, SettingsIcon } from '../training/training-icons'
import { Collapse } from '@/components/ui/collapse'
import { DateField } from '@/components/ui/date-field'
import { isPerfMode, setPerfMode } from '@/lib/perf-mode'

const supabase = createClient()

// ─── TYPES ────────────────────────────────────────────────────────
type Profile = {
  id: string; full_name: string; role: string; avatar_icon: string | null
  bio: string | null; weight_class: string | null
  body_weight: number | null
  sex: 'male' | 'female'
  current_squat_1rm: number | null; current_bench_1rm: number | null; current_deadlift_1rm: number | null
}
type AdminComp = {
  result_squat: number | null; result_bench: number | null; result_deadlift: number | null
  result_total: number | null; result_place: number | null; result_notes: string | null
  competition: { id: string; name: string; date: string; location: string | null; status: string }
}
type PrLog = {
  id: string; lift: 'squat' | 'bench' | 'deadlift' | 'other'
  reps: number; weight_kg: number; date: string; source: string; notes: string | null
}
type LeaderboardEntry = {
  id: string; full_name: string; avatar_icon: string | null; weight_class: string | null
  body_weight: number | null; sex: string | null
  training_total: number | null; latest_comp_total: number | null
  latest_comp_date: string | null; latest_body_weight: number | null
  current_squat_1rm: number | null; current_bench_1rm: number | null; current_deadlift_1rm: number | null
}

// ─── IPF GL POINTS ────────────────────────────────────────────────
const GL_PARAMS = {
  male:   { a: 1199.72839, b: 1025.18162, c: 0.00921 },
  female: { a: 610.32796,  b: 1045.59282, c: 0.03048 },
}
function calcGL(total: number, bw: number, sex: 'male' | 'female' = 'male'): number {
  if (!total || !bw) return 0
  const { a, b, c } = GL_PARAMS[sex]
  const denom = a - b * Math.exp(-c * bw)
  if (denom <= 0) return 0
  return Math.round((total * 100 / denom) * 100) / 100
}

// ─── SKUPINE ──────────────────────────────────────────────────────
const DB_CAT_TO_GROUP: Record<string, string> = {
  'Squat': 'SQUAT', 'Squat Variation': 'SQUAT',
  'Bench': 'BENCH', 'Bench Variation': 'BENCH',
  'Deadlift': 'DEADLIFT', 'Deadlift Variation': 'DEADLIFT',
  'Chest Upper': 'CHEST', 'Chest Mid': 'CHEST', 'Chest Lower': 'CHEST',
  'Delts Front': 'SHOULDERS', 'Delts Side': 'SHOULDERS', 'Delts Rear': 'SHOULDERS',
  'Back Upper': 'BACK', 'Back Mid': 'BACK', 'Back Lats': 'BACK', 'Erectors': 'BACK',
  'Biceps Inner': 'BICEPS', 'Biceps Outer': 'BICEPS', 'Biceps Brachialis': 'BICEPS',
  'Triceps Long': 'TRICEPS', 'Triceps Lateral': 'TRICEPS', 'Triceps Medial': 'TRICEPS',
  'Quads': 'QUADS', 'Hamstring': 'HAMSTRINGS', 'Glute': 'GLUTES', 'Adductors': 'QUADS',
  'Core': 'CORE', 'Knee Rehab': 'REHAB',
}
type MuscleEntry = { group: string; sets: number; tonnage: number }
type Lift = 'squat' | 'bench' | 'deadlift'

const LIFTS: [Lift, string][] = [['squat', 'Squat'], ['bench', 'Bench'], ['deadlift', 'Deadlift']]
const REPS = [1, 2, 3, 4, 5, 6, 8, 10, 12]
const sourceLabel = (s: string) => ({ manual: 'Ručni upis', training: 'Trening' }[s] ?? s)
const hrDate = (iso: string) => new Date(iso).toLocaleDateString('hr-HR')
const hrNum = (n: number, d = 1) => n.toLocaleString('hr-HR', { maximumFractionDigits: d })

// ─── ODABIR (spojeni gumbi) ───────────────────────────────────────
function Seg<T extends string>({ options, value, onChange, label }: { options: [T, string][]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="tp-seg" role="group" aria-label={label}>
      {options.map(([k, text]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{text}</button>)}
    </div>
  )
}

function RepChips({ value, onChange, has, lock }: { value: number; onChange: (r: number) => void; has: (r: number) => boolean; lock?: boolean }) {
  return (
    <div className="tp-reps" role="group" aria-label="Broj ponavljanja">
      {REPS.map(r => (
        <button key={r} type="button" className={has(r) ? 'has' : undefined} aria-pressed={value === r} disabled={lock && !has(r)} onClick={() => onChange(r)}>{r}RM</button>
      ))}
    </div>
  )
}

// ─── GRAF NAPRETKA ────────────────────────────────────────────────
function ProgressChart({ data }: { data: { date: string; value: number }[] }) {
  const [hovered, setHovered] = useState<number | null>(null)
  // crta se u stvarnoj širini okvira, da tekst na mobitelu ostane čitljiv
  const box = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(0)
  useEffect(() => {
    if (!box.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(box.current)
    return () => ro.disconnect()
  }, [])

  if (data.length === 0) return <div className="tp-none">Još nema upisanih liftova. Dodaj prvi u kartici Osobni rekordi.</div>
  if (data.length === 1) return (
    <div className="tp-none">
      <strong>{hrNum(data[0].value)}<small>kg</small></strong>
      {hrDate(data[0].date)}
    </div>
  )

  const H = 240, PX = 40, PR = 14, PT = 16, PB = 30
  const vals = data.map(d => d.value)
  const lo = Math.min(...vals), best = Math.max(...vals)
  // četiri okrugla koraka (5, 10, 20, 25, 50 kg) koji obuhvate sve vrijednosti
  const stepY = [5, 10, 20, 25, 50, 100].find(st => Math.floor(lo / st) * st + st * 4 >= best) ?? 100
  const yMin = Math.floor(lo / stepY) * stepY, yMax = yMin + stepY * 4
  const x = (i: number) => PX + (i / (data.length - 1)) * (W - PX - PR)
  const y = (v: number) => PT + ((yMax - v) / (yMax - yMin)) * (H - PT - PB)
  const pts = data.map((d, i) => ({ x: x(i), y: y(d.value), ...d }))
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')
  const step = Math.ceil(data.length / Math.max(2, Math.floor(W / 90)))
  const hov = hovered !== null ? pts[hovered] : null

  return (
    <div ref={box} className="tp-chart" style={{ height: H }}>
      {W > 0 && (
        <svg width={W} height={H} role="img" aria-label={`Napredak od ${hrNum(data[0].value)} do ${hrNum(data[data.length - 1].value)} kg, najbolje ${hrNum(best)} kg`}
          onPointerLeave={() => setHovered(null)}
          onPointerMove={e => {
            const px = e.clientX - e.currentTarget.getBoundingClientRect().left
            setHovered(Math.max(0, Math.min(data.length - 1, Math.round(((px - PX) / (W - PX - PR)) * (data.length - 1)))))
          }}>
          {[0, 1, 2, 3, 4].map(i => {
            const v = yMax - ((yMax - yMin) / 4) * i
            return (
              <g key={i}>
                <line x1={PX} x2={W - PR} y1={y(v)} y2={y(v)} className="grid" />
                <text x={PX - 10} y={y(v) + 4} textAnchor="end">{Math.round(v)}</text>
              </g>
            )
          })}
          {pts.map((p, i) => i % step === 0 && (
            <text key={i} x={p.x} y={H - 8} textAnchor={i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}>{new Date(p.date).toLocaleDateString('hr-HR', { month: 'short', year: '2-digit' })}</text>
          ))}
          <path d={`${line} L${pts[pts.length - 1].x} ${H - PB} L${pts[0].x} ${H - PB} Z`} className="area" />
          <path d={line} className="line" />
          {hov && <line x1={hov.x} x2={hov.x} y1={PT} y2={H - PB} className="cross" />}
          {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={hovered === i ? 6 : 4} className={p.value === best ? 'best' : undefined} />)}
        </svg>
      )}
      {hov && (
        <div className="tp-tip" style={hov.x > W / 2 ? { right: W - hov.x + 12, top: 8 } : { left: hov.x + 12, top: 8 }}>
          <strong>{hrNum(hov.value)}<small>kg</small></strong>
          <span>{hrDate(hov.date)}{hov.value === best && ' · najbolje'}</span>
        </div>
      )}
    </div>
  )
}

// ─── MIŠIĆNE SKUPINE ──────────────────────────────────────────────
function MuscleBars({ data, view }: { data: MuscleEntry[]; view: 'percent' | 'tonnage' }) {
  const val = (d: MuscleEntry) => view === 'percent' ? d.sets : d.tonnage
  const rows = data.filter(d => val(d) > 0).sort((a, b) => val(b) - val(a))
  const total = rows.reduce((s, d) => s + val(d), 0)
  if (!total) return <div className="tp-none">Nema podataka. Upiši serije u treningu da se ovdje prikažu.</div>
  const max = val(rows[0])
  return (
    <ul className="tp-bars">
      {rows.map(d => (
        <li key={d.group}>
          <b>{d.group}</b>
          <i><span style={{ width: `${(val(d) / max) * 100}%` }} /></i>
          <strong>{hrNum((val(d) / total) * 100)}%</strong>
          <small>{view === 'percent' ? `${d.sets} serija` : `${hrNum(d.tonnage / 1000)} t`}</small>
        </li>
      ))}
    </ul>
  )
}

// ─── ODABIR AVATARA ───────────────────────────────────────────────
function AvatarPicker({ current, onSelect, onClose }: {
  current: string; onSelect: (id: string) => void; onClose: () => void
}) {
  return (
    <Dialog.Root open onOpenChange={o => { if (!o) onClose() }}>
      <Dialog.Overlay className="tp-scrim">
        <Dialog.Content className="tp-modal" style={{ maxWidth: '520px' }} aria-describedby={undefined}>
          <div className="tp-modal-h">
            <Dialog.Title className="tp-h2" style={{ marginTop: 0 }}>Odaberi avatar</Dialog.Title>
            <Dialog.Close className="tp-icon" aria-label="Zatvori"><X size={16} /></Dialog.Close>
          </div>
          <div className="tp-modal-b tp-avatars">
            {AVATARS.map(av => (
              <button key={av.id} type="button" aria-pressed={current === av.id} onClick={() => { onSelect(av.id); onClose() }}>
                <AvatarSvg iconId={av.id} size={30} />
                <span>{av.label}</span>
              </button>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Overlay>
    </Dialog.Root>
  )
}

// ─── STRANICA ─────────────────────────────────────────────────────
export default function ProfilePage() {
  const [profile, setProfile]         = useState<Profile | null>(null)
  const [adminComps, setAdminComps]   = useState<AdminComp[]>([])
  const [prLogs, setPrLogs]           = useState<PrLog[]>([])
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
  const [completions, setCompletions] = useState<Record<string, { total: number; done: number; pct: number }>>({})
  const [loading, setLoading]         = useState(true)
  const [userId, setUserId]           = useState<string | null>(null)
  const [activeTab, setActiveTab]     = useState<'progress' | 'prs' | 'leaderboard' | 'settings'>('progress')
  // Način za slabije uređaje — postavka je po uređaju, pa se čita tek u pregledniku
  const [perfOn, setPerfOn] = useState(false)
  useEffect(() => { setPerfOn(isPerfMode()) }, [])
  const togglePerf = () => { const next = !perfOn; setPerfMode(next); setPerfOn(next) }
  const [progressLift, setProgressLift] = useState<'squat'|'bench'|'deadlift'>('squat')
  const [progressReps, setProgressReps] = useState<number>(1)
  const [prLift, setPrLift]           = useState<'squat'|'bench'|'deadlift'>('squat')
  const [prReps, setPrReps]           = useState(1)
  const [muscleData, setMuscleData]   = useState<MuscleEntry[]>([])
  const [muscleView, setMuscleView]   = useState<'percent'|'tonnage'>('percent')
  const [activeBlockName, setActiveBlockName] = useState<string | null>(null)
  const [isCoach, setIsCoach]         = useState(false)
  const [assignedLifterIds, setAssignedLifterIds] = useState<string[]>([])
  const [showAvatarPicker, setShowAvatarPicker] = useState(false)
  const [editingORM, setEditingORM]   = useState(false)
  const [ormVals, setOrmVals]         = useState({ squat: '', bench: '', deadlift: '', body_weight: '', sex: 'male' as 'male'|'female' })
  const router = useRouter()

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth'); return }
      setUserId(user.id)

      const [{ data: prof }, { data: athleteStat }, { data: prs }, { data: lb }, { data: workoutRows }] = await Promise.all([
        supabase.from('lifters').select('*').eq('id', user.id).single(),
        supabase.from('lwlup_members').select('id').eq('profile_id', user.id).maybeSingle(),
        supabase.from('pr_logs').select('*').eq('athlete_id', user.id).order('date', { ascending: false }),
        supabase.from('lifters').select('id, full_name, avatar_icon, weight_class, body_weight, sex, current_squat_1rm, current_bench_1rm, current_deadlift_1rm').in('role', ['lifter', 'trener']),
        supabase.from('workouts').select('athlete_id, completed'),
      ])

      if (prof?.role === 'trener') {
        setIsCoach(true)
        const { data: asgn } = await supabase.from('coach_assignments').select('lifter_id').eq('coach_id', user.id)
        setAssignedLifterIds((asgn ?? []).map((a: any) => a.lifter_id))
      }

      let compsData = null
      if (athleteStat?.id) {
        const { data } = await supabase
          .from('competition_athletes')
          .select('result_squat, result_bench, result_deadlift, result_total, result_place, result_notes, competition:competitions(id, name, date, location, status)')
          .eq('athlete_id', athleteStat.id)
        compsData = data
      }

      const compMap: Record<string, { total: number; done: number; pct: number }> = {}
      for (const w of (workoutRows ?? [])) {
        if (!w.athlete_id) continue
        if (!compMap[w.athlete_id]) compMap[w.athlete_id] = { total: 0, done: 0, pct: 0 }
        compMap[w.athlete_id].total++
        if (w.completed) compMap[w.athlete_id].done++
      }
      for (const k of Object.keys(compMap)) {
        const c = compMap[k]; c.pct = c.total > 0 ? Math.round((c.done / c.total) * 100) : 0
      }
      setCompletions(compMap)
      setProfile(prof as Profile)
      setAdminComps(((compsData ?? []) as unknown as AdminComp[]).sort((a, b) => b.competition.date.localeCompare(a.competition.date)))
      setPrLogs((prs ?? []) as PrLog[])
      setLeaderboard((lb ?? []) as LeaderboardEntry[])
      if (prof) setOrmVals({ squat: String(prof.current_squat_1rm ?? ''), bench: String(prof.current_bench_1rm ?? ''), deadlift: String(prof.current_deadlift_1rm ?? ''), body_weight: String(prof.body_weight ?? ''), sex: (prof.sex ?? 'male') as 'male'|'female' })

      try {
        const { data: activeBlock } = await supabase.from('blocks').select('id, name').eq('athlete_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
        if (activeBlock?.name) setActiveBlockName(activeBlock.name)

        const { data: setLogs } = await supabase.from('set_logs').select('workout_exercise_id, reps, weight_kg').eq('athlete_id', user.id).eq('completed', true)
        if (!setLogs || setLogs.length === 0) { setLoading(false); return }

        const weIds = [...new Set(setLogs.map((s: any) => s.workout_exercise_id as string))]
        const { data: weRows } = await supabase.from('workout_exercises').select('id, ex:exercises(category)').in('id', weIds)
        if (!weRows || weRows.length === 0) { setLoading(false); return }

        let filteredWeIds = new Set(weIds)
        if (activeBlock) {
          const { data: wks } = await supabase.from('weeks').select('id').eq('block_id', activeBlock.id)
          const wkIds = (wks ?? []).map((w: any) => w.id)
          if (wkIds.length > 0) {
            const { data: wos } = await supabase.from('workouts').select('id').in('week_id', wkIds)
            const woIds = (wos ?? []).map((w: any) => w.id)
            if (woIds.length > 0) {
              const { data: blockWes } = await supabase.from('workout_exercises').select('id').in('workout_id', woIds)
              if (blockWes && blockWes.length > 0) filteredWeIds = new Set(blockWes.map((w: any) => w.id as string))
            }
          }
        }

        const weGroupMap: Record<string, string> = {}
        for (const we of weRows) {
          const cat = (we.ex as any)?.category as string
          if (!cat) continue
          const grp = DB_CAT_TO_GROUP[cat]
          if (grp) weGroupMap[we.id] = grp
        }

        const groupMap: Record<string, { sets: number; tonnage: number }> = {}
        for (const sl of setLogs) {
          if (!filteredWeIds.has(sl.workout_exercise_id)) continue
          const grp = weGroupMap[sl.workout_exercise_id]
          if (!grp) continue
          if (!groupMap[grp]) groupMap[grp] = { sets: 0, tonnage: 0 }
          groupMap[grp].sets++
          groupMap[grp].tonnage += (parseFloat(String(sl.reps)) || 0) * (Number(sl.weight_kg) || 0)
        }
        const result = Object.entries(groupMap).map(([group, v]) => ({ group, ...v }))
        if (result.length > 0) setMuscleData(result)
      } catch (e) { console.error('muscle chart error:', e) }

      setLoading(false)
    }
    init()
  }, [])

  const saveAvatar = async (iconId: string) => {
    if (!userId) return
    await supabase.from('lifters').update({ avatar_icon: iconId }).eq('id', userId)
    setProfile(p => p ? { ...p, avatar_icon: iconId } : p)
    setLeaderboard(lb => lb.map(e => e.id === userId ? { ...e, avatar_icon: iconId } : e))
  }

  const saveORMs = async () => {
    if (!userId) return
    const data = {
      current_squat_1rm:    ormVals.squat       ? Number(ormVals.squat)       : null,
      current_bench_1rm:    ormVals.bench       ? Number(ormVals.bench)       : null,
      current_deadlift_1rm: ormVals.deadlift    ? Number(ormVals.deadlift)    : null,
      body_weight:          ormVals.body_weight ? Number(ormVals.body_weight) : null,
      sex: ormVals.sex,
    }
    await supabase.from('lifters').update(data).eq('id', userId)
    setProfile(p => p ? { ...p, ...data } : p)
    setLeaderboard(lb => lb.map(e => e.id === userId ? { ...e, body_weight: data.body_weight, sex: data.sex } : e))
    setEditingORM(false)
  }

  const addPrLog = async (lift: PrLog['lift'], reps: number, weight: number, date: string) => {
    if (!userId) return
    const { data: row } = await supabase.from('pr_logs').insert({ athlete_id: userId, lift, reps, weight_kg: weight, date, source: 'manual' }).select('*').single()
    if (row) setPrLogs(p => [row as PrLog, ...p])
  }

  const deletePrLog = async (id: string) => {
    await supabase.from('pr_logs').delete().eq('id', id)
    setPrLogs(p => p.filter(x => x.id !== id))
  }

  const bestByReps = (lift: 'squat'|'bench'|'deadlift', reps: number): PrLog | null => {
    const filtered = prLogs.filter(p => p.lift === lift && p.reps === reps)
    if (!filtered.length) return null
    return filtered.reduce((best, cur) => cur.weight_kg > best.weight_kg ? cur : best)
  }

  const lbSorted = useMemo(() =>
    [...leaderboard]
      .map(e => {
        const c = completions[e.id] ?? { total: 0, done: 0, pct: 0 }
        const t = (Number(e.current_squat_1rm) || 0) + (Number(e.current_bench_1rm) || 0) + (Number(e.current_deadlift_1rm) || 0)
        return { ...e, training_total: t || null, compTotal: c.total, compDone: c.done, compPct: c.pct }
      })
      .sort((a, b) => b.compPct - a.compPct || b.compDone - a.compDone)
  , [leaderboard, completions])

  if (loading) return (
    <div className="tp">
      <main className="tp-wrap tp-wrap--page">
        <div role="status" aria-live="polite" className="tp-load">
          <div className="tp-eyebrow"><span>Učitavamo tvoj profil…</span></div>
          {[0, 1, 2].map(i => <div key={i} className="tp-skel" style={{ animationDelay: `${i * 0.15}s` }} />)}
        </div>
      </main>
    </div>
  )
  if (!profile) return null

  const currentAvatar = profile.avatar_icon ?? 'barbell'
  const trainingTotal = (profile.current_squat_1rm ?? 0) + (profile.current_bench_1rm ?? 0) + (profile.current_deadlift_1rm ?? 0)
  const glPoints = calcGL(trainingTotal, profile.body_weight ?? 0, profile.sex)
  const [firstName, ...restName] = (profile.full_name ?? '').trim().split(/\s+/)
  const roleLabel = { admin: 'Admin', trener: 'Trener' }[profile.role] ?? 'Lifter'
  const chartData = prLogs.filter(p => p.lift === progressLift && p.reps === progressReps).reverse().map(p => ({ date: p.date, value: p.weight_kg }))
  const best = bestByReps(prLift, prReps)
  const liftLogs = prLogs.filter(p => p.lift === prLift)
  const liftName = Object.fromEntries(LIFTS)[prLift]

  const openTab = (tab: typeof activeTab) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: tab === activeTab && !calm ? 'smooth' : 'instant' })
    setActiveTab(tab)
  }

  return (
    <div className="tp">
      <div className="t-fx tp-grain" />
      <AppNav
        athleteName={profile.full_name ?? ''}
        isAdmin={profile.role === 'admin' || profile.role === 'trener'}
        role={profile.role === 'trener' ? 'trener' : profile.role === 'admin' ? 'admin' : undefined}
        onLogout={async () => { await supabase.auth.signOut(); router.push('/') }}
        avatarIcon={profile.avatar_icon ?? 'barbell'}
        userId={userId ?? undefined}
      />

      <main className="tp-wrap tp-wrap--page">
        {/* na mobitelu plutajuća traka s ikonama, isto kao na treningu */}
        <div className="tp-tabbar">
          <div className="tp-tabs tp-tabs--4" role="tablist" aria-label="Dijelovi profila"
            style={{ '--n': 4, '--i': Math.max(0, ['progress', 'prs', 'leaderboard', 'settings'].indexOf(activeTab)) } as React.CSSProperties}>
            <span className="tp-tabs-thumb" aria-hidden />
            {([['progress', 'Napredak', ProgressIcon], ['prs', 'Osobni rekordi', RecordIcon], ['leaderboard', 'Leaderboard', RankIcon], ['settings', 'Postavke', SettingsIcon]] as const).map(([tab, label, Icon]) => (
              <button key={tab} role="tab" aria-selected={activeTab === tab} className="tp-tab" onClick={() => openTab(tab)}><Icon /><span>{label}</span></button>
            ))}
          </div>
        </div>

        {/* ── ZAGLAVLJE ── */}
        <div className="tp-top">
          <div className="tp-hero tp-me">
            <button type="button" className="tp-ava" onClick={() => setShowAvatarPicker(true)} aria-label="Promijeni avatar">
              <AvatarSvg iconId={currentAvatar} size={44} color="#fff" />
              <i><Pencil size={11} /></i>
            </button>
            <div className="tp-hero-l">
              <div className="tp-eyebrow">
                <b>{roleLabel}</b>
                {profile.weight_class && <><i /><span>{profile.weight_class}</span></>}
                {profile.body_weight ? <><i /><span>{hrNum(profile.body_weight)} kg</span></> : null}
                {glPoints > 0 && <><i /><span>{hrNum(glPoints, 2)} GL</span></>}
              </div>
              <h1 className="tp-name">{firstName}{restName.length > 0 && <> <span className="tp-outline">{restName.join(' ')}</span></>}</h1>
            </div>
          </div>
          <div className="tp-sum">
            <div className="tp-cells tp-stats tp-stats--solo">
              {([['Squat', profile.current_squat_1rm], ['Bench', profile.current_bench_1rm], ['Deadlift', profile.current_deadlift_1rm], ['Total', trainingTotal || null]] as const).map(([label, v]) => (
                <div key={label} className="tp-stat"><span className="tp-label">{label}</span><b>{v != null ? <>{hrNum(Number(v))}<small>kg</small></> : '—'}</b></div>
              ))}
            </div>
          </div>
          <button type="button" className="tp-btn" onClick={() => setEditingORM(v => !v)} aria-expanded={editingORM}><Pencil size={13} className="still" /> Uredi podatke</button>
        </div>

        <Collapse open={editingORM}>
          <div className="tp-card tp-box tp-edit">
            <div className="tp-edit-f">
              {([['squat', 'Squat 1RM'], ['bench', 'Bench 1RM'], ['deadlift', 'Deadlift 1RM'], ['body_weight', 'Tjelesna (kg)']] as const).map(([k, label]) => (
                <label key={k} className="tp-field">
                  <span className="tp-label">{label}</span>
                  <input type="number" inputMode="decimal" step={k === 'body_weight' ? '0.1' : '0.5'} value={ormVals[k]} onChange={e => setOrmVals(o => ({ ...o, [k]: e.target.value }))} />
                </label>
              ))}
              <div className="tp-field">
                <span className="tp-label">Spol</span>
                <Seg label="Spol" options={[['male', 'M'], ['female', 'Ž']]} value={ormVals.sex} onChange={sex => setOrmVals(o => ({ ...o, sex }))} />
              </div>
            </div>
            <div className="tp-edit-b">
              <button type="button" className="tp-btn" onClick={() => setEditingORM(false)}>Odustani</button>
              <button type="button" className="tp-btn tp-btn--fill" onClick={saveORMs}><Check size={14} /> Spremi</button>
            </div>
          </div>
        </Collapse>

        {/* ══ NAPREDAK ══ */}
        {activeTab === 'progress' && (
          <div className="tp-stack">
            <section className="tp-card tp-box">
              <div className="tp-box-h">
                <h2 className="tp-h3">Napredak</h2>
                <Seg label="Lift" options={LIFTS} value={progressLift} onChange={setProgressLift} />
              </div>
              <RepChips value={progressReps} onChange={setProgressReps} lock has={r => prLogs.some(p => p.lift === progressLift && p.reps === r)} />
              <ProgressChart key={`${progressLift}-${progressReps}`} data={chartData} />
            </section>

            <section className="tp-card tp-box">
              <div className="tp-box-h">
                <div>
                  <span className="tp-label">{activeBlockName ?? 'Aktivni blok'}</span>
                  <h2 className="tp-h3">Mišićne skupine</h2>
                </div>
                <Seg label="Prikaz" options={[['percent', '% serija'], ['tonnage', 'Tonaža']]} value={muscleView} onChange={setMuscleView} />
              </div>
              <MuscleBars data={muscleData} view={muscleView} />
            </section>

            <section className="tp-card tp-box">
              <div className="tp-box-h"><h2 className="tp-h3">Natjecanja</h2></div>
              {adminComps.length === 0 ? (
                <div className="tp-none">Trener još nije upisao tvoje rezultate s natjecanja.</div>
              ) : (
                <div className="tp-table">
                  <table>
                    <thead><tr><th>Natjecanje</th><th>Datum</th><th>SQ</th><th>BP</th><th>DL</th><th>Total</th><th>Mj.</th><th className="wide">Bilješka</th></tr></thead>
                    <tbody>
                      {adminComps.map((c, i) => (
                        <tr key={i}>
                          <td><b>{c.competition.name}</b></td>
                          <td>{hrDate(c.competition.date)}</td>
                          {[c.result_squat, c.result_bench, c.result_deadlift].map((v, j) => <td key={j}>{v ?? '—'}</td>)}
                          <td><strong>{c.result_total ?? '—'}</strong></td>
                          <td className={c.result_place === 1 ? 'first' : undefined}>{c.result_place ? `${c.result_place}.` : '—'}</td>
                          <td className="wide">{c.result_notes ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* ══ OSOBNI REKORDI ══ */}
        {activeTab === 'prs' && (
          <div className="tp-stack">
            <section className="tp-card tp-box tp-best">
              <div className="tp-box-h">
                <h2 className="tp-h3">{liftName} {prReps}RM</h2>
                <Seg label="Lift" options={LIFTS} value={prLift} onChange={setPrLift} />
              </div>
              <RepChips value={prReps} onChange={setPrReps} has={r => !!bestByReps(prLift, r)} />
              {best ? (
                <div className="tp-best-n">
                  <strong>{hrNum(best.weight_kg)}<small>kg</small></strong>
                  <span>{[hrDate(best.date), sourceLabel(best.source), best.notes].filter(Boolean).join(' · ')}</span>
                </div>
              ) : <div className="tp-none">Još nemaš upisan {prReps}RM za {liftName}. Dodaj ga ispod.</div>}
            </section>

            <AddPrForm prLift={prLift} prReps={prReps} onAdd={addPrLog} />

            <section className="tp-card tp-box">
              <div className="tp-box-h"><h2 className="tp-h3">Sve upisano</h2><span className="tp-label">{liftName}</span></div>
              {liftLogs.length === 0 ? <div className="tp-none">Nema upisanih liftova za {liftName}.</div> : (
                <ul className="tp-log">
                  {liftLogs.map(p => (
                    <li key={p.id}>
                      <span className="tp-label">{p.reps}RM</span>
                      <b>{hrNum(p.weight_kg)} <small>kg</small></b>
                      <span className="n">{p.notes}</span>
                      <span>{hrDate(p.date)}</span>
                      <em>{sourceLabel(p.source)}</em>
                      <button type="button" className="tp-icon tp-icon--bare" onClick={() => deletePrLog(p.id)} aria-label={`Obriši ${hrNum(p.weight_kg)} kg`}><Trash2 size={14} /></button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* ══ LEADERBOARD ══ */}
        {activeTab === 'leaderboard' && (
          <div className="tp-stack">
            <section className="tp-card tp-box">
              <div className="tp-box-h"><h2 className="tp-h3">Odrađeni treninzi</h2><span className="tp-label">Po postotku</span></div>
              {lbSorted.length === 0 ? <div className="tp-none">Još nema dovoljno podataka.</div> : (
                <ol className="tp-rank">
                  {lbSorted.map((e, i) => (
                    <li key={e.id} className={e.id === userId ? 'me' : undefined}>
                      <span className={'r' + (i < 3 ? ' top' : '')}>{i + 1}</span>
                      <span className="a"><AvatarSvg iconId={e.avatar_icon ?? 'barbell'} size={20} color="#fff" /></span>
                      <div className="w">
                        <b>{e.full_name}{e.id === userId && <em>Ti</em>}</b>
                        <i><span style={{ width: `${e.compPct}%` }} /></i>
                      </div>
                      <small>{e.compDone}/{e.compTotal}</small>
                      <strong>{e.compPct}<small>%</small></strong>
                    </li>
                  ))}
                </ol>
              )}
              <p className="tp-hint">Kod istog postotka bolji je tko ima više odrađenih treninga.</p>
            </section>
          </div>
        )}

        {/* ══ POSTAVKE ══ */}
        {activeTab === 'settings' && (
          <div className="tp-stack">
            <section className="tp-card tp-box tp-set-row">
              <div>
                <h2 className="tp-h3">Način za slabije uređaje</h2>
                <p>Isključuje animacije, zamućenja, sjene i pozadinske efekte. Na starijim mobitelima stranica radi znatno brže.</p>
                <p>Vrijedi samo za ovaj uređaj.</p>
              </div>
              <button type="button" role="switch" aria-checked={perfOn} aria-label="Način za slabije uređaje" onClick={togglePerf} className="tp-tgl"><span /></button>
            </section>
          </div>
        )}
      </main>

      {showAvatarPicker && <AvatarPicker current={currentAvatar} onSelect={saveAvatar} onClose={() => setShowAvatarPicker(false)} />}
    </div>
  )
}

// ─── NOVI REKORD ──────────────────────────────────────────────────
function AddPrForm({ prLift, prReps, onAdd }: {
  prLift: 'squat'|'bench'|'deadlift'
  prReps: number
  onAdd: (lift: 'squat'|'bench'|'deadlift', reps: number, weight: number, date: string) => Promise<void>
}) {
  const [weight, setWeight] = useState('')
  const [date, setDate]     = useState(new Date().toISOString().split('T')[0])
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    if (!weight || !date) return
    setSaving(true)
    try {
      await onAdd(prLift, prReps, Number(weight), date)
      setWeight('')
    } catch (e) {
      console.error('PR submit error:', e)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="tp-card tp-box">
      <div className="tp-box-h"><h2 className="tp-h3">Dodaj rekord</h2><span className="tp-label">{Object.fromEntries(LIFTS)[prLift]} {prReps}RM</span></div>
      <div className="tp-add">
        <label className="tp-field">
          <span className="tp-label">Težina (kg)</span>
          <input type="number" inputMode="decimal" step="0.5" value={weight} placeholder="npr. 150" onChange={e => setWeight(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()} />
        </label>
        <label className="tp-field">
          <span className="tp-label">Datum</span>
          <DateField value={date} onChange={setDate} />
        </label>
        <button type="button" className="tp-btn tp-btn--fill" onClick={submit} disabled={saving || !weight}>
          {saving ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Plus size={14} />} Upiši
        </button>
      </div>
    </section>
  )
}
