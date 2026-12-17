'use client'
import { ProgramIcon, HubIcon, MeetIcon } from './training-icons'
import * as Popover from '@radix-ui/react-popover'
import { toast } from '@/components/ui/toast'
import { confirmDialog } from '@/components/ui/confirm'
import { Collapse } from '@/components/ui/collapse'
import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import dynamic from 'next/dynamic'
import { createClient } from '@/lib/supabase/client'
import { Loader2, Plus, Check, ChevronDown, ChevronRight, History as HistoryIcon, TrendingUp } from 'lucide-react'
import { useRouter } from 'next/navigation'
import type { Block, BlockSummary, Week, Exercise, WorkoutExercise, Workout } from './types'
import { AppNav, EditableField, CompetitionBanner, WeekPanel } from './training-components'
import { currentBlockOf, prepareNewBlock, setCurrentBlock, withCurrent } from '@/lib/current-block'
import { BlockSuggestionsProvider } from './block-suggestions'
import { totalTonnage } from './training-setplan'
import { LiftPriorityView } from './training-priority'
import { cacheSet, meetKeys } from '@/lib/meetCache'

const supabase = createClient()

// Stablo bloka — samo kolone koje UI stvarno čita. Prije je bio select('*') na
// svakoj razini (a u switchBlock i exercise:exercises(*)), što je vuklo
// created_at/updated_at/video_url i notes vježbe koje nitko ne prikazuje.
const BLOCK_SELECT = 'id, athlete_id, name, start_date, end_date, goal, status, notes, '
  + 'weeks(id, block_id, week_number, start_date, end_date, notes, '
  + 'workouts(id, week_id, athlete_id, day_name, workout_date, completed, completion_date, notes, overall_rpe, duration_minutes, '
  + 'workout_exercises(id, workout_id, exercise_id, exercise_order, planned_sets, planned_reps, planned_weight_kg, '
  + 'planned_rpe, planned_rest_seconds, planned_tempo, target_rpe, coach_note, actual_sets, actual_reps, '
  + 'actual_weight_kg, actual_rpe, actual_note, notes, completed, set_plan, '
  + 'exercise:exercises(id, name, category))))'
const HubTab = dynamic(() => import('./training-hub').then(module => module.HubTab), { ssr: false, loading: TrainingLoader })
// prozori: učitaju se tek kad ih lifter otvori
const PrevBlockLiftsModal = dynamic(() => import('./PrevBlockLifts').then(module => module.PrevBlockLiftsModal), { ssr: false })
const BlockProjectionsModal = dynamic(() => import('./BlockProjections').then(module => module.BlockProjectionsModal), { ssr: false })
const MeetDayTab = dynamic(() => import('./training-meet').then(module => module.MeetDayTab), { ssr: false, loading: TrainingLoader })

// ─── LOADER ───────────────────────────────────────────────────────
// Kostur treninga dok stižu podaci — umjesto "Nema bloka", koji bi bljesnuo
// prije nego što baza uopće odgovori.
function TrainingLoader() {
  return (
    <div role="status" aria-live="polite" className="tp-load">
      <div className="tp-eyebrow"><span>Učitavamo tvoj trening…</span></div>
      {[0, 1, 2].map(i => <div key={i} className="tp-skel" style={{ animationDelay: `${i * 0.15}s` }} />)}
    </div>
  )
}

// ─── MAIN PAGE ────────────────────────────────────────────────────
export default function TrainingPage() {
  const [block, setBlock] = useState<Block | null>(null)
  const [allBlocks, setAllBlocks] = useState<BlockSummary[]>([])
  const [showPrevLifts, setShowPrevLifts] = useState(false)
  const [showProjections, setShowProjections] = useState(false)
  const [showBlockSelector, setShowBlockSelector] = useState(false)
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [loading, setLoading] = useState(true)
  // Prikazani su podaci iz keša, a svježi se još dohvaćaju iz baze
  const [refreshing, setRefreshing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [athleteName, setAthleteName] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [isCoach, setIsCoach] = useState(false)
  const [userRole, setUserRole] = useState<'admin' | 'trener' | undefined>(undefined)
  const [avatarIcon, setAvatarIcon] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'program' | 'hub' | 'meet'>('program')
  const [heroOpen, setHeroOpen] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem('training:activeTab') as 'program' | 'hub' | 'meet' | null
    if (saved && ['program', 'hub', 'meet'].includes(saved)) setActiveTab(saved)
  }, [])
  useEffect(() => { localStorage.setItem('training:activeTab', activeTab) }, [activeTab])
  // Traka je uvijek pri ruci, pa se dio mijenja i usred duge stranice: novi počinje od vrha.
  // Dodir na već otvoreni dio vraća na vrh.
  const openTab = (tab: 'program' | 'hub' | 'meet') => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: tab === activeTab && !calm ? 'smooth' : 'instant' })
    setActiveTab(tab)
  }
  const router = useRouter()

  const handleLogout = async () => { await supabase.auth.signOut(); router.push('/') }


  useEffect(() => {
    const init = async () => {
      setLoading(true)
      try {
        const { data: { session } } = await supabase.auth.getSession()
        const uid = session?.user?.id
        if (!uid) { setError('Nisi prijavljen/a.'); setLoading(false); return }
        setUserId(uid)

        const CACHE_KEY = `lwl:training:${uid}`
        let hadCache = false
        try {
          const raw = localStorage.getItem(CACHE_KEY)
          if (raw) {
            const c = JSON.parse(raw)
            setBlock(c.block)
            setExercises(c.exercises ?? [])
            setAllBlocks(c.allBlocks ?? [])
            setAthleteName(c.athleteName ?? '')
            setIsAdmin(c.isAdmin ?? false)
            setIsCoach(c.isCoach ?? false)
            if (c.userRole) setUserRole(c.userRole)
            setAvatarIcon(c.avatarIcon ?? 'barbell')
            setLoading(false)
            // Keš je odmah na ekranu, a svježi podaci tek stižu → prikaži "dohvaćamo"
            hadCache = true
            setRefreshing(true)
          }
        } catch { /* corrupt cache */ }

        const fetchFailed = () => setError(hadCache
          ? 'Nije uspjelo dohvaćanje najnovijih podataka — prikazani su zadnji spremljeni.'
          : 'Greška pri učitavanju treninga. Provjeri vezu i osvježi stranicu.')

        const [
          { data: profile },
          { data: rawBlock, error: blockErr },
          { data: ab, error: abErr },
        ] = await Promise.all([
          supabase.from('lifters').select('full_name, role, avatar_icon').eq('id', uid).single(),
          supabase.from('blocks')
            .select(BLOCK_SELECT)
            .eq('athlete_id', uid).eq('status', 'active')
            .order('created_at', { ascending: false }).limit(1).maybeSingle(),
          supabase.from('blocks').select('id, name, status, start_date, end_date')
            .eq('athlete_id', uid).order('created_at', { ascending: false }),
        ])

        // Neuspio upit NIJE isto što i "nema bloka". Bez ovoga bi mrežna greška
        // prikazala "Nema bloka" i još ga spremila u keš za sljedeći ulazak.
        if (blockErr || abErr) { fetchFailed(); return }

        const role = profile?.role
        const athleteNameVal = profile?.full_name ?? session.user.email?.split('@')[0] ?? 'Atleta'
        const isAdminVal = role === 'admin' || role === 'trener'
        const isCoachVal = role === 'trener'
        setAthleteName(athleteNameVal)
        setIsAdmin(isAdminVal)
        setIsCoach(isCoachVal)
        if (role === 'admin' || role === 'trener') setUserRole(role as 'admin' | 'trener')
        setAvatarIcon(profile?.avatar_icon ?? 'barbell')
        // katalog treba samo biraču vježbi (admin) — dohvaća se tek ako je uređivanje uključeno
        if (canEdit) {
          supabase.from('exercises').select('id, name, category').order('category').order('name')
            .then(({ data, error }) => { if (!error) setExercises((data ?? []) as Exercise[]) })
        }
        setAllBlocks((ab ?? []) as BlockSummary[])

        // Fallback: nema bloka sa statusom 'active' (npr. plan kopiran iz predloška ostaje
        // 'planned') → prikaži najnoviji blok koji lifter ima, da uvijek nešto vidi.
        // BLOCK_SELECT je spojen iz dijelova pa ga supabase-js ne zna parsirati
        // (tip ispadne GenericStringError) — oblik stabla opisuju Week/Workout tipovi
        let blockData: any = rawBlock
        if (!blockData && (ab?.length ?? 0) > 0) {
          const { data: fb, error: fbErr } = await supabase.from('blocks')
            .select(BLOCK_SELECT)
            .eq('id', (ab as BlockSummary[])[0].id).maybeSingle()
          if (fbErr) { fetchFailed(); return }
          blockData = fb
        }
        if (blockData?.weeks) {
          blockData.weeks.sort((a: Week, b: Week) => a.week_number - b.week_number)
          blockData.weeks.forEach((w: Week) => {
            w.workouts?.sort((a: Workout, b: Workout) => a.workout_date.localeCompare(b.workout_date))
            w.workouts?.forEach((wo: Workout) => wo.workout_exercises?.sort((a: WorkoutExercise, b: WorkoutExercise) => a.exercise_order - b.exercise_order))
          })
        }

        setBlock(blockData)
        setLoading(false)
        setRefreshing(false)

        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({
            block: blockData, allBlocks: ab,
            athleteName: athleteNameVal, isAdmin: isAdminVal, isCoach: isCoachVal,
            userRole: isAdminVal ? role : undefined, avatarIcon: profile?.avatar_icon ?? 'barbell',
          }))
        } catch { /* storage quota */ }

        if (blockData?.weeks) {
          injectSetProgress(blockData, uid).then(injected => setBlock(injected))
        }

        // Meet Day u pozadini — tek sad, da na prvom prikazu ne otima veze
        // kritičnim upitima (prije je kretao prvi, i prije samog bloka).
        Promise.all([
          supabase.from('competitions').select('id,name,date,location,status').order('date', { ascending: false }),
          supabase.from('meet_attempts').select('*').eq('athlete_id', uid).order('created_at', { ascending: false }),
          supabase.from('lifters').select('body_weight, sex').eq('id', uid).single(),
        ]).then(([comps, atts, prof]) => {
          if (comps.data)  cacheSet(meetKeys.competitions(),  comps.data, 5 * 60_000)
          if (atts.data)   cacheSet(meetKeys.attempts(uid),   atts.data,  30_000)
          if (prof.data)   cacheSet(meetKeys.profile(uid),    prof.data,  2 * 60_000)
        })
      } catch { setError('Greška pri učitavanju.') } finally { setLoading(false); setRefreshing(false) }
    }
    init()
  }, [])

  // Nema Realtime pretplate na vježbe. Realtime namjerno nije ovdje. Tablice treninga nisu u Realtime publikaciji, pa
  // ova pretplata nikad nije primila nijedan događaj — a samo njezino otvaranje
  // budilo je Realtime, koji pri pokretanju radi DDL i zamrzne API na 20–30 s.

  const effectiveAthleteId = userId

  const injectSetProgress = async (blockData: Block, uid: string) => {
    const allWeIds = (blockData.weeks ?? []).flatMap((w: Week) =>
      (w.workouts ?? []).flatMap((wo: Workout) => (wo.workout_exercises ?? []).map((we: WorkoutExercise) => we.id))
    )
    if (allWeIds.length === 0) return blockData
    const { data: setLogs } = await supabase
      .from('set_logs')
      .select('workout_exercise_id, weight_kg, reps, completed')
      .eq('athlete_id', uid)
      .in('workout_exercise_id', allWeIds)
    if (!setLogs) return blockData
    const byWeId: Record<string, typeof setLogs> = {}
    for (const sl of setLogs) {
      if (!byWeId[sl.workout_exercise_id]) byWeId[sl.workout_exercise_id] = []
      byWeId[sl.workout_exercise_id].push(sl)
    }
    // Novi objekti, ne izmjena postojećih: s istom referencom React ne iscrta ponovno,
    // pa se započete serije ne bi vidjele dok lifter nešto ne klikne.
    return {
      ...blockData,
      weeks: blockData.weeks?.map((w: Week) => ({
        ...w,
        workouts: w.workouts?.map((wo: Workout) => ({
          ...wo,
          workout_exercises: wo.workout_exercises?.map((we: WorkoutExercise) => {
            const logs = byWeId[we.id] ?? []
            return {
              ...we,
              _totalSets: Math.max(logs.length, we.planned_sets ?? 0),
              _completedSets: logs.filter((l: any) => l.completed).length,
              _tonnage: totalTonnage(logs),
            }
          }),
        })),
      })),
    }
  }

  const addWeek = async () => {
    if (!block || !userId) return; setSaving(true)
    const ew = block.weeks ?? []; const weekNum = ew.length + 1
    const lastEnd = ew.length > 0 ? new Date(ew[ew.length - 1].end_date) : new Date(block.start_date)
    const startDate = new Date(lastEnd); if (ew.length > 0) startDate.setDate(startDate.getDate() + 1)
    const endDate = new Date(startDate); endDate.setDate(startDate.getDate() + 6)
    const { data, error } = await supabase.from('weeks').insert({ block_id: block.id, week_number: weekNum, start_date: startDate.toISOString().split('T')[0], end_date: endDate.toISOString().split('T')[0] }).select('*').single()
    if (!error && data) setBlock(b => b ? { ...b, weeks: [...(b.weeks ?? []), { ...data, workouts: [] }] } : b)
    setSaving(false)
  }

  const addBlock = async (name: string) => {
    if (!userId) return; setSaving(true)
    const today = new Date(); const endDate = new Date(today); endDate.setDate(today.getDate() + 84)
    // novi blok ne postaje trenutni sam — trener ga označi kvačicom (osim prvog bloka)
    const prep = await prepareNewBlock(supabase, allBlocks)
    if (prep.error) { toast.error(`Greška pri zaključavanju trenutnog bloka: ${prep.error}`); setSaving(false); return }
    if (prep.pinnedId) setAllBlocks(bs => withCurrent(bs, prep.pinnedId!) as BlockSummary[])
    const { data, error } = await supabase.from('blocks').insert({ athlete_id: effectiveAthleteId, name, start_date: today.toISOString().split('T')[0], end_date: endDate.toISOString().split('T')[0], status: prep.status }).select('id, name, status, start_date, end_date').single()
    if (error) toast.error(`Greška pri kreiranju bloka: ${error.message}`)
    if (data) {
      setAllBlocks(b => [data as BlockSummary, ...b])
      await switchBlock(data.id)
    }
    setSaving(false)
  }

  // Trenutni = označen kvačicom (inače zadnji kreirani). Otvoreni blok može biti i stariji.
  const currentBlock = currentBlockOf(allBlocks)

  // Odabir bloka samo ga otvara — pregled starog bloka ne mijenja trenutni.
  const switchBlock = async (blockId: string) => {
    setLoading(true)

    const { data: raw } = await supabase.from('blocks').select(BLOCK_SELECT).eq('id', blockId).single()
    const data: any = raw
    if (data) {
      data.weeks?.sort((a: Week, b: Week) => a.week_number - b.week_number)
      data.weeks?.forEach((w: Week) => {
        w.workouts?.sort((a: Workout, b: Workout) => a.workout_date.localeCompare(b.workout_date))
        w.workouts?.forEach((wo: Workout) => wo.workout_exercises?.sort((a: WorkoutExercise, b: WorkoutExercise) => a.exercise_order - b.exercise_order))
      })
      const injected = userId ? await injectSetProgress(data, userId) : data
      setBlock(injected)
    }
    setShowBlockSelector(false); setLoading(false)
  }

  /** Kvačica (trener/admin): blok postaje trenutni. Otvoreni blok ostaje isti. */
  const makeCurrent = async (blockId: string) => {
    const err = await setCurrentBlock(supabase, blockId, allBlocks)
    if (err) { toast.error(`Greška pri postavljanju trenutnog bloka: ${err}`); return }
    setAllBlocks(bs => withCurrent(bs, blockId) as BlockSummary[])
    setBlock(b => b ? { ...b, status: b.id === blockId ? 'active' : (b.status === 'active' ? 'planned' : b.status) } : b)
  }

  const deleteWeek = async (weekId: string) => {
    await supabase.from('weeks').delete().eq('id', weekId)
    setBlock(b => b ? { ...b, weeks: b.weeks?.filter(w => w.id !== weekId) } : b)
  }

  const copyWeek = async (weekId: string) => {
    if (!block) return; setSaving(true)
    const src = block.weeks?.find(w => w.id === weekId)
    if (!src) { setSaving(false); return }
    const ew = block.weeks ?? []
    const weekNum = ew.length + 1
    const lastEnd = new Date(ew[ew.length - 1].end_date)
    const startDate = new Date(lastEnd); startDate.setDate(lastEnd.getDate() + 1)
    const endDate = new Date(startDate); endDate.setDate(startDate.getDate() + 6)
    const { data: newWeek } = await supabase.from('weeks').insert({
      block_id: block.id, week_number: weekNum,
      start_date: startDate.toISOString().split('T')[0],
      end_date: endDate.toISOString().split('T')[0],
      notes: src.notes,
    }).select('*').single()
    if (!newWeek) { setSaving(false); return }
    const newWorkouts: Workout[] = []
    for (let i = 0; i < (src.workouts?.length ?? 0); i++) {
      const wo = src.workouts![i]
      const d = new Date(startDate); d.setDate(startDate.getDate() + i)
      const { data: nwo } = await supabase.from('workouts').insert({
        week_id: newWeek.id, athlete_id: effectiveAthleteId,
        day_name: wo.day_name, workout_date: d.toISOString().split('T')[0],
        completed: false, notes: wo.notes,
      }).select('*').single()
      if (!nwo) continue
      const newExercises: WorkoutExercise[] = []
      for (const ex of (wo.workout_exercises ?? [])) {
        const { data: nex } = await supabase.from('workout_exercises').insert({
          workout_id: nwo.id, exercise_id: ex.exercise_id,
          exercise_order: ex.exercise_order,
          planned_sets: ex.planned_sets, planned_reps: ex.planned_reps,
          planned_weight_kg: ex.planned_weight_kg, planned_rpe: ex.planned_rpe,
          planned_rest_seconds: ex.planned_rest_seconds, planned_tempo: ex.planned_tempo,
          target_rpe: ex.target_rpe, coach_note: ex.coach_note,
        }).select('*, exercise:exercises(*)').single()
        if (nex) newExercises.push(nex as WorkoutExercise)
      }
      newWorkouts.push({ ...nwo, workout_exercises: newExercises })
    }
    setBlock(b => b ? { ...b, weeks: [...(b.weeks ?? []), { ...newWeek, workouts: newWorkouts }] } : b)
    setSaving(false)
  }

  const copyBlock = async () => {
    if (!block) return
    const name = prompt(`Kopiraj blok "${block.name}" pod nazivom:`)
    if (!name?.trim()) return
    setSaving(true)
    const today = new Date()
    const endDate = new Date(today); endDate.setDate(today.getDate() + 84)
    // kopija je novi blok → ne postaje trenutna sama
    const prep = await prepareNewBlock(supabase, allBlocks)
    if (prep.error) { toast.error(`Greška pri zaključavanju trenutnog bloka: ${prep.error}`); setSaving(false); return }
    if (prep.pinnedId) setAllBlocks(bs => withCurrent(bs, prep.pinnedId!) as BlockSummary[])
    const { data: nb } = await supabase.from('blocks').insert({
      athlete_id: effectiveAthleteId, name: name.trim(),
      start_date: today.toISOString().split('T')[0],
      end_date: endDate.toISOString().split('T')[0],
      status: prep.status,
    }).select('id, name, status, start_date, end_date').single()
    if (!nb) { setSaving(false); return }
    for (let wi = 0; wi < (block.weeks?.length ?? 0); wi++) {
      const sw = block.weeks![wi]
      const wStart = new Date(today); wStart.setDate(today.getDate() + wi * 7)
      const wEnd = new Date(wStart); wEnd.setDate(wStart.getDate() + 6)
      const { data: nw } = await supabase.from('weeks').insert({
        block_id: nb.id, week_number: sw.week_number,
        start_date: wStart.toISOString().split('T')[0],
        end_date: wEnd.toISOString().split('T')[0], notes: sw.notes,
      }).select('*').single()
      if (!nw) continue
      for (let di = 0; di < (sw.workouts?.length ?? 0); di++) {
        const wo = sw.workouts![di]
        const d = new Date(wStart); d.setDate(wStart.getDate() + di)
        const { data: nwo } = await supabase.from('workouts').insert({
          week_id: nw.id, athlete_id: effectiveAthleteId,
          day_name: wo.day_name, workout_date: d.toISOString().split('T')[0],
          completed: false, notes: wo.notes,
        }).select('*').single()
        if (!nwo) continue
        for (const ex of (wo.workout_exercises ?? [])) {
          await supabase.from('workout_exercises').insert({
            workout_id: nwo.id, exercise_id: ex.exercise_id,
            exercise_order: ex.exercise_order,
            planned_sets: ex.planned_sets, planned_reps: ex.planned_reps,
            planned_weight_kg: ex.planned_weight_kg, planned_rpe: ex.planned_rpe,
            planned_rest_seconds: ex.planned_rest_seconds, planned_tempo: ex.planned_tempo,
            target_rpe: ex.target_rpe, coach_note: ex.coach_note,
          })
        }
      }
    }
    setAllBlocks(bs => [nb as BlockSummary, ...bs])
    await switchBlock(nb.id)
    setSaving(false)
  }

  const deleteBlock = async () => {
    if (!block) return
    if (!(await confirmDialog({ title: `Obrisati blok "${block.name}"?`, description: 'Ova radnja je nepovratna i briše sve tjedne i treninge.', confirmLabel: 'Obriši', destructive: true }))) return
    setSaving(true)
    const { error: delErr } = await supabase.from('blocks').delete().eq('id', block.id)
    if (delErr) { toast.error(`Greška pri brisanju bloka: ${delErr.message}`); setSaving(false); return }
    const wasCurrent = currentBlock?.id === block.id
    const remaining = allBlocks.filter(b => b.id !== block.id)
    const next = currentBlockOf(remaining)
    if (next && wasCurrent) {
      // obrisan je trenutni → trenutni postaje zadnji kreirani
      const err = await setCurrentBlock(supabase, next.id, remaining)
      if (err) toast.error(`Greška pri postavljanju trenutnog bloka: ${err}`)
      setAllBlocks(withCurrent(remaining, next.id) as BlockSummary[])
    } else {
      setAllBlocks(remaining)
    }
    if (next) await switchBlock(next.id)
    else setBlock(null)
    setSaving(false)
  }

  const updateWeek = useCallback(async (weekId: string, data: Partial<Week>) => {
    await supabase.from('weeks').update(data).eq('id', weekId)
    setBlock(b => b ? { ...b, weeks: b.weeks?.map(w => w.id === weekId ? { ...w, ...data } : w) } : b)
  }, [])
  const addWorkout = useCallback(async (weekId: string) => {
    if (!userId) return; setSaving(true)
    let week: Week | undefined
    setBlock(b => { week = b?.weeks?.find(w => w.id === weekId); return b })
    if (!week) { setSaving(false); return }
    const nd = week.workouts?.length ?? 0
    const d = new Date(week.start_date); d.setDate(d.getDate() + nd)
    const { data, error } = await supabase.from('workouts').insert({ week_id: weekId, athlete_id: userId, day_name: `Dan ${nd + 1}`, workout_date: d.toISOString().split('T')[0], completed: false }).select('*').single()
    if (!error && data) setBlock(b => b ? { ...b, weeks: b.weeks?.map(w => w.id === weekId ? { ...w, workouts: [...(w.workouts ?? []), { ...data, workout_exercises: [] }] } : w) } : b)
    setSaving(false)
  }, [userId])
  const updateWorkout = useCallback(async (workoutId: string, data: Partial<Workout>) => {
    // completion_date is entered manually in the day footer — no longer auto-stamped on complete
    const payload: Partial<Workout> = { ...data }
    setBlock(b => b ? { ...b, weeks: b.weeks?.map(w => ({ ...w, workouts: w.workouts?.map(wo => wo.id === workoutId ? { ...wo, ...payload } : wo) })) } : b)
    await supabase.from('workouts').update(payload).eq('id', workoutId)
  }, [])
  const deleteWorkout = useCallback(async (workoutId: string) => {
    await supabase.from('workouts').delete().eq('id', workoutId)
    setBlock(b => b ? { ...b, weeks: b.weeks?.map(w => ({ ...w, workouts: w.workouts?.filter(wo => wo.id !== workoutId) })) } : b)
  }, [])
  const addExercise = useCallback(async (workoutId: string, ex: Exercise) => {
    setSaving(true)
    let order = 1
    setBlock(b => {
      const workout = b?.weeks?.flatMap(w => w.workouts ?? []).find(w => w.id === workoutId)
      order = (workout?.workout_exercises?.length ?? 0) + 1
      return b
    })
    const { data, error } = await supabase.from('workout_exercises').insert({ workout_id: workoutId, exercise_id: ex.id, exercise_order: order, planned_sets: 3, planned_reps: '5' }).select('*, exercise:exercises(*)').single()
    if (!error && data) setBlock(b => b ? { ...b, weeks: b.weeks?.map(w => ({ ...w, workouts: w.workouts?.map(wo => wo.id === workoutId ? { ...wo, workout_exercises: [...(wo.workout_exercises ?? []), data] } : wo) })) } : b)
    setSaving(false)
  }, [])
  const LIFTER_FIELDS: (keyof WorkoutExercise)[] = ['actual_sets','actual_reps','actual_weight_kg','actual_rpe','actual_note','completed','_completedSets','_totalSets','_tonnage']

  const canEdit = false // Admini/treneri editiraju isključivo kroz admin panel

  const RUNTIME_ONLY = ['_completedSets', '_totalSets', '_tonnage']
  const updateExercise = useCallback(async (weId: string, data: Partial<WorkoutExercise>) => {
    const filtered = canEdit
      ? data
      : Object.fromEntries(Object.entries(data).filter(([k]) => LIFTER_FIELDS.includes(k as keyof WorkoutExercise)))
    if (Object.keys(filtered).length === 0) return
    const forDb = Object.fromEntries(Object.entries(filtered).filter(([k]) => !RUNTIME_ONLY.includes(k)))
    setBlock(b => b ? { ...b, weeks: b.weeks?.map(w => ({ ...w, workouts: w.workouts?.map(wo => ({ ...wo, workout_exercises: wo.workout_exercises?.map(we => we.id === weId ? { ...we, ...filtered } : we) })) })) } : b)
    if (Object.keys(forDb).length > 0) await supabase.from('workout_exercises').update(forDb).eq('id', weId)
  }, [canEdit])
  const deleteExercise = useCallback(async (weId: string) => {
    await supabase.from('workout_exercises').delete().eq('id', weId)
    setBlock(b => b ? { ...b, weeks: b.weeks?.map(w => ({ ...w, workouts: w.workouts?.map(wo => ({ ...wo, workout_exercises: wo.workout_exercises?.filter(we => we.id !== weId) })) })) } : b)
  }, [])

  const { totalWorkouts, completedWorkouts, totalSets, doneSets, pct } = useMemo(() => {
    const allWorkouts = block?.weeks?.flatMap(w => w.workouts ?? []) ?? []
    const totalWorkouts = allWorkouts.length
    const completedWorkouts = allWorkouts.filter(w => w.completed).length
    const allExercises = allWorkouts.flatMap(wo => wo.workout_exercises ?? [])
    const totalSets = allExercises.reduce((s, e) => s + (e._totalSets ?? e.planned_sets ?? 0), 0)
    const doneSets = allExercises.reduce((s, e) => {
      const fromLogs = e._completedSets ?? 0
      const fromCompleted = e.completed ? (e._totalSets ?? e.planned_sets ?? 0) : 0
      return s + Math.max(fromLogs, fromCompleted)
    }, 0)
    const pct = totalSets > 0
      ? Math.round((doneSets / totalSets) * 100)
      : totalWorkouts > 0 ? Math.round((completedWorkouts / totalWorkouts) * 100) : 0
    return { totalWorkouts, completedWorkouts, totalSets, doneSets, pct }
  }, [block])

  // Tjedan u kojem je lifter sada: prvi koji nije do kraja odrađen
  const currentWeek = block?.weeks?.find(w => (w.workouts ?? []).some(wo => !wo.completed))
  const [firstName, ...restName] = athleteName.trim().split(/\s+/)

  return (
    <div className="tp">
      <div className="t-fx tp-grain" style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.08'/%3E%3C/svg%3E")` }} />

      <AppNav athleteName={athleteName} isAdmin={isAdmin} role={userRole} onLogout={handleLogout} avatarIcon={avatarIcon} userId={userId ?? undefined} />

      <main className="tp-wrap" style={{ paddingTop: '56px', paddingBottom: '80px' }}>
        {/* ── TABOVI (+ indikator osvježavanja sa strane); na mobitelu su ikone u plutajućoj traci pri dnu ── */}
        <div className="tp-tabbar">
          <div className="tp-tabs" role="tablist" aria-label="Dijelovi treninga">
            {([['program', 'Program', ProgramIcon], ['hub', 'Hub i alati', HubIcon], ['meet', 'Meet Day', MeetIcon]] as const).map(([tab, label, Icon]) => (
              <button key={tab} role="tab" aria-selected={activeTab === tab} className="tp-tab" onClick={() => openTab(tab)}><Icon /><span>{label}</span></button>
            ))}
          </div>
          {refreshing && activeTab === 'program' && block && (
            <div role="status" aria-live="polite" className="tp-sync">
              <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} /> Dohvaćamo najnovije podatke
            </div>
          )}
        </div>

        {/* ── PROGRAM TAB ── */}
        {activeTab === 'program' && (<>

          {/* Loading — i dok se osvježava keš u kojem nije bilo bloka */}
          {(loading || (refreshing && !block)) && <TrainingLoader />}

          {error && <div role="alert" className="tp-error">{error}</div>}

          {/* No block — tek kad je baza stvarno odgovorila, ne dok se još dohvaća */}
          {!loading && !refreshing && !block && (
            <div className="tp-empty">
              {allBlocks.length > 0 ? (<>
                <h2 className="tp-h2">Odaberi <em>blok</em></h2>
                <p>Klikni blok koji želiš trenirati.</p>
                <div className="tp-cells">
                  {allBlocks.map((b: BlockSummary) => (
                    <button key={b.id} onClick={() => switchBlock(b.id)} className="tp-opt">
                      <span>
                        <b>{b.name}</b>
                        <small>{b.id === currentBlock?.id ? 'Trenutni' : b.status === 'completed' ? 'Završen' : 'Planiran'}</small>
                      </span>
                      <ChevronRight size={15} className="tp-chev" />
                    </button>
                  ))}
                </div>
              </>) : (<>
                <h2 className="tp-h2">Nema <em>programa</em></h2>
                <p>Tvoj trener još nije kreirao program. Javi se treneru za više informacija.</p>
              </>)}
            </div>
          )}

          {!loading && block && (<>

            {/* ── ZAGLAVLJE: blok, ime, brojke ── */}
            <div className="tp-top">
            <div className="tp-hero">
              <div className="tp-hero-l">
                <div className="tp-eyebrow">
                  <b>{block.name}</b>
                  {currentWeek && <><i /><span>Tjedan {currentWeek.week_number} od {block.weeks?.length}</span></>}
                </div>
                <h1 className="tp-name">
                  {firstName || athleteName}
                  {restName.length > 0 && <> <span className="tp-outline">{restName.join(' ')}</span></>}
                </h1>
              </div>
            </div>
            <button className="tp-btn" aria-expanded={heroOpen} onClick={() => setHeroOpen(v => !v)}>
              Detalji bloka <ChevronDown size={14} />
            </button>
            <div className="tp-sum">
            <div className="tp-cells tp-stats">
              {[
                { num: block.weeks?.length ?? 0, sub: '', label: 'Tjedana' },
                { num: completedWorkouts, sub: `/${totalWorkouts}`, label: 'Treninga' },
                { num: doneSets, sub: `/${totalSets}`, label: 'Serija' },
                { num: pct, sub: '%', label: 'Napredak' },
              ].map(s => (
                <div key={s.label} className="tp-stat">
                  <span className="tp-label">{s.label}</span>
                  <b>{s.num}<small>{s.sub}</small></b>
                </div>
              ))}
            </div>
            <div className="tp-bar" aria-hidden><span style={{ width: `${pct}%` }} /></div>
            </div>
            </div>

            {/* ── DETALJI BLOKA (otvara gumb gore) ── */}
            <Collapse open={heroOpen}>
              <div className="tp-details">
                {/* aktivni blok (izbor) + odbrojavanje do natjecanja */}
                <div className="tp-row2">
                  <Popover.Root open={showBlockSelector} onOpenChange={setShowBlockSelector}>
                    <div style={{ position: 'relative', minWidth: 0 }}>
                      <Popover.Trigger asChild>
                        <button className="tp-card tp-pick">
                          <span style={{ minWidth: 0 }}>
                            <span className="tp-label">Aktivni blok</span>
                            <span className="tp-pick-t">{block.name}</span>
                          </span>
                          {saving ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite', flexShrink: 0 }} /> : <ChevronDown size={16} className={'tp-chev' + (showBlockSelector ? ' up' : '')} />}
                        </button>
                      </Popover.Trigger>

                      {/* Izbor bloka + preimenovanje (upravljanje blokom na jednom mjestu).
                          Escape u polju za naziv prekida samo uređivanje, ne zatvara listu */}
                      <Popover.Content className="ui-pop tp-pop" side="bottom" align="start" sideOffset={6} collisionPadding={12}
                        onEscapeKeyDown={e => { if ((e.target as HTMLElement | null)?.tagName === 'INPUT') e.preventDefault() }}
                        style={{ width: 'var(--radix-popover-trigger-width)' }}>
                        <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
                          {allBlocks.map((b: BlockSummary) => {
                            const isCurrent = b.id === currentBlock?.id
                            return (
                              <div key={b.id} className="tp-opt-row">
                                <button onClick={() => switchBlock(b.id)} className={'tp-opt' + (b.id === block.id ? ' on' : '')}>
                                  <i className={'tp-dot' + (isCurrent ? ' on' : '')} />
                                  <span>
                                    <b>{b.name}</b>
                                    <small>{isCurrent && <em>Trenutni · </em>}{b.start_date} — {b.end_date}</small>
                                  </span>
                                </button>
                                {/* kvačica mijenja trenutni blok — samo trener i admin */}
                                {isAdmin && (
                                  <button onClick={() => { if (!isCurrent) makeCurrent(b.id) }}
                                    aria-pressed={isCurrent}
                                    aria-label={isCurrent ? `${b.name} je trenutni blok` : `Označi ${b.name} kao trenutni blok`}
                                    title={isCurrent ? 'Trenutni blok' : 'Označi kao trenutni blok'}
                                    style={{ display: 'grid', placeItems: 'center', padding: '0 14px', background: 'transparent', border: 'none', borderLeft: '1px solid var(--t-border)', cursor: isCurrent ? 'default' : 'pointer', color: isCurrent ? '#fff' : 'rgba(255,255,255,0.35)', flexShrink: 0 }}>
                                    <span style={{ width: '20px', height: '20px', borderRadius: '50%', display: 'grid', placeItems: 'center', border: '1.5px solid currentColor' }}>
                                      <Check size={11} strokeWidth={3} />
                                    </span>
                                  </button>
                                )}
                              </div>
                            )
                          })}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '11px 16px', borderTop: '1px solid var(--t-border)', background: 'var(--t-s2)' }}>
                          <span className="tp-label">Naziv</span>
                          <EditableField value={block.name} placeholder="Naziv programa"
                            onSave={async v => {
                              await supabase.from('blocks').update({ name: v }).eq('id', block.id)
                              setBlock(b => b ? { ...b, name: v } : b)
                              setAllBlocks(bs => bs.map(b2 => b2.id === block.id ? { ...b2, name: v } : b2) as BlockSummary[])
                            }} />
                        </div>
                      </Popover.Content>
                    </div>
                  </Popover.Root>

                  {/* Kad nema nadolazećih natjecanja banner vrati null → prazan div se skriva (:empty) i blok zauzme cijeli red */}
                  <div className="hero-comp" style={{ minWidth: 0 }}>{userId && <CompetitionBanner userId={userId} />}</div>
                </div>

                <div className="tp-cells tp-acts">
                  <button onClick={() => setShowPrevLifts(true)} className="tp-act">
                    <HistoryIcon size={18} />
                    <span><b>Prošli blok</b><small>kilaže iz prošlog bloka</small></span>
                    <ChevronRight size={16} />
                  </button>
                  <button onClick={() => setShowProjections(true)} className="tp-act">
                    <TrendingUp size={18} />
                    <span><b>Projekcije</b><small>cilj i skokovi po tjednima</small></span>
                    <ChevronRight size={16} />
                  </button>
                </div>

                {userId && <LiftPriorityView athleteId={userId} blockId={block.id} />}
              </div>
            </Collapse>
            {showPrevLifts && effectiveAthleteId && (
              <PrevBlockLiftsModal athleteId={effectiveAthleteId} currentBlockId={block.id} onClose={() => setShowPrevLifts(false)} />
            )}
            {showProjections && effectiveAthleteId && (
              <BlockProjectionsModal athleteId={effectiveAthleteId} blockId={currentBlock?.id ?? block.id} blockName={currentBlock?.name ?? block.name} canEdit={false} onClose={() => setShowProjections(false)} />
            )}

            {/* ── ADMIN/TRENER BANNER ── */}
            {(isAdmin || isCoach) && (
              <div className="tp-note">
                <span>Pregledavaš trening kao lifter. Program uređuješ u {isCoach ? 'trener' : 'admin'} panelu.</span>
                <a href={isCoach ? '/trainer' : '/admin'} className="tp-btn">{isCoach ? 'Trener panel' : 'Admin panel'} <ChevronRight size={14} /></a>
              </div>
            )}

            <div className="tp-head">
              <h2 className="tp-h2">Trening <em>program</em></h2>
              <span className="tp-label">{block.weeks?.length ?? 0} tjedana · {totalSets} serija</span>
            </div>
          </>)}
        </>)}

        {activeTab === 'hub' && <HubTab athleteName={athleteName} userId={userId ?? undefined} />}
        {activeTab === 'meet' && userId && <div className="tp-meet"><MeetDayTab userId={userId} isAdmin={isAdmin} /></div>}

        {/* ─── POPIS TJEDANA ─────────────────────────────────────── */}
        {activeTab === 'program' && !loading && block && (
          <div key={block.id} style={{ animation: 'panelSlideIn 0.38s cubic-bezier(0.16,1,0.3,1)' }}>
            {(block.weeks?.length ?? 0) === 0 && (
              <div className="tp-empty" style={{ marginTop: 0 }}><p>Program je prazan. Trener još slaže tjedne.</p></div>
            )}
            {/* Prijedlozi kilaža (sivi tekst) za top serije — jedno učitavanje po bloku */}
            <BlockSuggestionsProvider athleteId={effectiveAthleteId ?? ''} blockId={block.id}>
            {block.weeks?.map(week => (
              <WeekPanel key={week.id} week={week} exercises={exercises} isAdmin={canEdit} isCurrent={week.id === currentWeek?.id} userId={userId ?? ''}
                onDeleteWeek={deleteWeek} onCopyWeek={copyWeek} onUpdateWeek={updateWeek} onAddWorkout={addWorkout}
                onUpdateWorkout={updateWorkout} onDeleteWorkout={deleteWorkout}
                onAddExercise={addExercise} onUpdateExercise={updateExercise} onDeleteExercise={deleteExercise} />
            ))}
            </BlockSuggestionsProvider>
            {canEdit && (
              <button onClick={addWeek} className="add-week-btn">
                <Plus size={13} /> DODAJ TJEDAN {block.weeks ? block.weeks.length + 1 : 1}
              </button>
            )}
          </div>
        )}
      </main>

      <style>{`
        @keyframes fadeUp        { from { opacity:0; transform:translateY(10px) } to { opacity:1; transform:none } }
        @keyframes panelSlideIn  { from { opacity:0; transform:translateY(18px) } to { opacity:1; transform:translateY(0) } }
        @keyframes spin          { to { transform:rotate(360deg) } }
        .cat-btn { padding:4px 12px; font-size:0.62rem; letter-spacing:0.12em; font-weight:600; cursor:pointer; transition:all 0.15s; font-family:var(--fm); background: transparent; color:#555; border: 1px solid var(--t-border); border-radius:var(--t-r-sm); }
        .cat-btn:hover { border-color: var(--t-border-hi); color:#aaa; }
        .cat-btn-active { background: #e0e0e0 !important; color:#000 !important; border-color: #e0e0e0 !important; }

        .icon-btn-danger { background: transparent; border: none; cursor:pointer; color:#555; padding:4px; display:flex; align-items:center; justify-content:center; transition:color 0.15s; border-radius:4px; }
        .icon-btn-danger:hover { color:#ef4444; background: #1a0a0a; }
        .icon-btn { width:28px; height:28px; border-radius:var(--t-r-sm); border: 1px solid var(--t-border); background: var(--t-s2); display:grid; place-items:center; color:rgba(255,255,255,0.55); cursor:pointer; transition:all 0.2s; }
        .icon-btn:hover { border-color: var(--t-border-hi); color:#fff; background: var(--t-s3); }

        .add-btn { width:100%; padding:10px; background: var(--t-s2); border: 1px dashed var(--t-border); color:rgba(255,255,255,0.55); cursor:pointer; display:flex; align-items:center; justify-content:center; gap:7px; font-size:0.6rem; letter-spacing:0.22em; font-family:var(--fm); font-weight:700; transition:all 0.2s; border-radius:var(--t-r-sm); }
        .add-btn:hover { border-color: var(--t-border-hi); color:rgba(255,255,255,0.65); background: var(--t-s3); }

        .add-week-btn { width:100%; padding:18px; background: var(--t-s2); border: 1px dashed var(--t-border); color:rgba(255,255,255,0.55); cursor:pointer; display:flex; align-items:center; justify-content:center; gap:10px; font-size:0.62rem; letter-spacing:0.3em; font-family:var(--fm); font-weight:800; transition:all 0.2s; border-radius:var(--t-r); margin-top:8px; }
        .add-week-btn:hover { border-color: var(--t-border-hi); color:rgba(255,255,255,0.65); background: var(--t-s3); }

        .action-btn { display:flex; align-items:center; gap:7px; background: transparent; border: none; color:#555; cursor:pointer; font-size:0.58rem; letter-spacing:0.2em; font-family:var(--fm); font-weight:800; transition:all 0.15s; white-space:nowrap; padding:0 16px; }
        .action-btn:hover { color:#e0e0e0; }

        @keyframes popIn    { from { opacity:0; transform:scale(0.96) translateY(4px) } to { opacity:1; transform:none } }
        @keyframes panelIn  { from { opacity:0; transform:translateY(8px) } to { opacity:1; transform:none } }
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button { -webkit-appearance:none; margin:0; }
        input[type=number] { -moz-appearance:textfield; }

        @media (max-width:480px) { .set-log-header, .set-log-row { grid-template-columns:44px 1fr 1fr 64px 36px !important; } }
        /* ≤360px: zadrži SVE stupce (uklj. REPS) — samo ih stisni da stanu u jedan red */
        @media (max-width:360px) {
          .set-log-header, .set-log-row { grid-template-columns:32px 1fr 1fr 46px 30px !important; }
        }
        @media (max-width:480px) { .gl-lifts-grid { grid-template-columns:1fr !important; } }
      `}</style>

    </div>
  )
}
