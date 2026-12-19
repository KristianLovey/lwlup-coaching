'use client'
// ───────────────────────────────────────────────────────────
// Walterov planer treninga (admin → Upisivanje treninga).
// Blok → tjedni → dani → vježbe sa serijama. Kilaže se računaju iz e1RM-a
// bloka i formula (src/lib/block-programming.ts), spremaju se gumbom
// "Spremi blok" preko /api/admin/planer.
// ───────────────────────────────────────────────────────────
import './planer.css'
import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { toast } from '@/components/ui/toast'
import { confirmDialog } from '@/components/ui/confirm'
import { Num } from '@/components/ui/num'
import { Collapse } from '@/components/ui/collapse'
import {
  ChevronDown, ChevronLeft, ChevronRight, Copy, ExternalLink, Loader2, MoreHorizontal, Pencil, Plus, RotateCcw, Square, Trash2, X, ArrowUpRight, Lock,
} from 'lucide-react'
import { currentBlockOf } from '@/lib/current-block'
import {
  WEEKLY_SETS, rangeStatus, fmtFactor, canMakeBackoff, rowLabels, isManual,
  type Lift, type SetRow, type ResolvedSet,
} from '@/lib/block-programming'
import type { Exercise } from '../../training/types'
import { groupLabel, volumeGroup, LIFT_NAME, type CatalogItem, type DbExercise, type GroupId } from './catalog'
import {
  loadBlockList, loadBlock, loadLifterMaxes, savePayload, hasChanges, isDirty, resolveExercise,
  weekVolume, weekSets, daySets, accByGroup, impactOf, suggestionsFor, isDeload, liftOf, replaceDay, dayLocked,
  PRIORITIES, METHOD_LABEL,
  type PBlock, type PExercise, type PDay, type PWeek, type BlockListItem, type Priority,
} from './model'
import {
  BlocksDialog, CopyBlockDialog, BlockSettingsDialog, ExerciseSettingsDialog, FormulaDialog, AddExerciseDialog,
  CopyTargetDialog, FatigueInfoDialog, AccDialog, HandbookDialog, type CopyTarget,
} from './dialogs'
import { PortalCtx, LevelBadge, parseNum, kgText, numText, initials } from './ui'

const supabase = createClient()

async function postApi(path: string, body: unknown) {
  const { data: { session } } = await supabase.auth.getSession()
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify(body) })
  return res.json().catch(() => ({ error: `HTTP ${res.status}` }))
}

type View = 'blok' | 'tjedan' | 'uredi'
type Dlg =
  | { kind: 'blocks' } | { kind: 'copyBlock' } | { kind: 'settings' } | { kind: 'handbook' } | { kind: 'fatigue' } | { kind: 'acc' }
  | { kind: 'exSettings'; d: number; e: number }
  | { kind: 'formula'; d: number; e: number; r: number }
  | { kind: 'add'; d: number; item: CatalogItem | null }
  | { kind: 'copyDay'; d: number } | { kind: 'copyWeek' }

const LIFTS: Lift[] = ['SQ', 'BP', 'DL']
const lastBlockKey = (athleteId: string) => `planer:block:${athleteId}`

export function BlockPlanner({ athlete, exercises, onClassic }: {
  athlete: { id: string; full_name: string; role?: string }
  exercises: Exercise[]
  onClassic: () => void
}) {
  const [blocks, setBlocks] = useState<BlockListItem[]>([])
  const [draft, setDraft] = useState<PBlock | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [view, setView] = useState<View>('blok')
  const [weekIdx, setWeekIdx] = useState(0)
  const [focusDay, setFocusDay] = useState<number | null>(null)
  const [dlg, setDlg] = useState<Dlg | null>(null)
  const [busy, setBusy] = useState(false)
  const [moreOpen, setMoreOpen] = useState<Record<string, boolean>>({})
  const [flash, setFlash] = useState<string | null>(null)
  const [portal, setPortal] = useState<HTMLElement | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const pdfUrl = useRef<string | null>(null)
  const dbExercises: DbExercise[] = useMemo(() => exercises.map(e => ({ id: e.id, name: e.name, category: e.category })), [exercises])

  useEffect(() => { setPortal((rootRef.current?.closest('.lwl-admin-os') as HTMLElement | null) ?? null) }, [])

  const maxes = useCallback(() => loadLifterMaxes(supabase, athlete.id), [athlete.id])

  const openBlock = useCallback(async (id: string, keep?: PBlock | null) => {
    setLoading(true)
    setError(null)
    try {
      const b = await loadBlock(supabase, id, maxes)
      // bez stupca planner postavke žive samo u pregledniku: zadrži ih nakon spremanja
      if (keep && keep.id === b.id && !b.plannerColumn) b.settings = keep.settings
      setDraft(b)
      localStorage.setItem(lastBlockKey(athlete.id), id)
    } catch (e: any) {
      setError(e.message ?? 'Blok se nije učitao')
    } finally { setLoading(false) }
  }, [athlete.id, maxes])

  // prvo učitavanje: zadnje otvoreni blok, inače trenutni
  useEffect(() => {
    let off = false
    ;(async () => {
      try {
        const list = await loadBlockList(supabase, athlete.id)
        if (off) return
        setBlocks(list)
        if (list.length === 0) { setLoading(false); return }
        const stored = localStorage.getItem(lastBlockKey(athlete.id))
        const pick = list.find(b => b.id === stored) ?? currentBlockOf([...list].reverse()) ?? list[list.length - 1]
        await openBlock(pick.id)
      } catch (e: any) {
        if (!off) { setError(e.message ?? 'Blokovi se nisu učitali'); setLoading(false) }
      }
    })()
    return () => { off = true }
  }, [athlete.id, openBlock])

  const dirty = useMemo(() => (draft ? isDirty(draft) : false), [draft])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const mutate = useCallback((fn: (b: PBlock) => void) => {
    setDraft(d => { if (!d) return d; const n = structuredClone(d); fn(n); return n })
  }, [])

  // ── spremanje ──
  const saveBlock = useCallback(async (b: PBlock, quiet = false): Promise<boolean> => {
    const payload = savePayload(b)
    if (!hasChanges(payload)) { if (!quiet) toast.info('Nema promjena za spremanje.'); return true }
    setSaving(true)
    try {
      const res = await postApi('/api/admin/planer', { action: 'save', ...payload })
      if (res?.error) { toast.error(`Greška pri spremanju: ${res.error}`); return false }
      if (res?.data?.plannerSaved === false) toast.error('e1RM i deload nisu spremljeni: u bazi još nema stupca blocks.planner.')
      if (res?.data?.skipped?.length) toast.info(`Započeti treninzi se ne mijenjaju (${res.data.skipped.length}).`)
      if (!quiet) toast.success('Blok spremljen')
      return true
    } finally { setSaving(false) }
  }, [])

  const saveAndReload = useCallback(async (b: PBlock | null = draft) => {
    if (!b) return false
    const ok = await saveBlock(b)
    if (ok) {
      const fresh = await loadBlock(supabase, b.id, maxes).catch(() => null)
      if (fresh) { if (!fresh.plannerColumn) fresh.settings = b.settings; setDraft(fresh) }
      if (b.name !== b.savedName) setBlocks(await loadBlockList(supabase, athlete.id).catch(() => blocks))
    }
    return ok
  }, [draft, saveBlock, maxes, athlete.id, blocks])

  const switchBlock = async (id: string) => {
    setDlg(null)
    if (!draft || id === draft.id) return
    if (dirty && !(await saveBlock(draft, true))) return
    setView('blok'); setWeekIdx(0); setFocusDay(null)
    await openBlock(id)
  }

  const copyBlock = async (name: string) => {
    if (!draft) return
    setBusy(true)
    try {
      if (dirty && !(await saveBlock(draft, true))) return
      const res = await postApi('/api/admin/planer', { action: 'copy', sourceBlockId: draft.id, name })
      if (res?.error && !res?.data?.id) { toast.error(`Kopija nije napravljena: ${res.error}`); return }
      if (res?.error) toast.error(res.error)
      setBlocks(await loadBlockList(supabase, athlete.id))
      setDlg(null); setView('blok'); setWeekIdx(0)
      await openBlock(res.data.id)
      toast.success('Kopija otvorena')
    } finally { setBusy(false) }
  }

  // ── PDF i ispis ──
  const openPdf = async (page?: number) => {
    const win = window.open('', '_blank')
    try {
      if (!pdfUrl.current) {
        const { data: { session } } = await supabase.auth.getSession()
        const res = await fetch('/api/admin/prirucnik', { headers: { Authorization: `Bearer ${session?.access_token}` } })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        pdfUrl.current = URL.createObjectURL(await res.blob())
      }
      const url = pdfUrl.current + (page ? `#page=${page}` : '')
      if (win) win.location.href = url
      else window.location.assign(url)
    } catch (e: any) {
      win?.close()
      toast.error(`Priručnik se nije otvorio: ${e.message}`)
    }
  }
  useEffect(() => () => { if (pdfUrl.current) URL.revokeObjectURL(pdfUrl.current) }, [])

  const printWeek = () => {
    const html = document.documentElement
    html.classList.add('pl-printing')
    const done = () => { html.classList.remove('pl-printing'); window.removeEventListener('afterprint', done) }
    window.addEventListener('afterprint', done)
    window.print()
  }

  // ── uređivanje ──
  const week: PWeek | null = draft?.weeks[weekIdx] ?? null

  const editEx = (d: number, e: number, fn: (ex: PExercise) => void) => mutate(b => { const ex = b.weeks[weekIdx]?.days[d]?.exercises[e]; if (ex && !ex.locked) fn(ex) })

  const removeExercise = async (d: number, e: number) => {
    const day = week?.days[d]; const ex = day?.exercises[e]
    if (!day || !ex || ex.locked) return
    const ok = await confirmDialog({
      title: 'Ukloniti vježbu?',
      description: `W${week!.number} · ${day.dayName} · ${ex.item.name} · Broj serija koje će se ukloniti · ${ex.rows.length}`,
      confirmLabel: 'Potvrdi uklanjanje', cancelLabel: 'Odustani', destructive: true,
    })
    if (!ok) return
    mutate(b => {
      const dd = b.weeks[weekIdx].days[d]
      const [gone] = dd.exercises.splice(e, 1)
      if (gone?.weId) b.removed.push(gone.weId)
    })
    setDlg(null)
  }

  const addExercise = (d: number, ex: PExercise) => {
    mutate(b => { b.weeks[weekIdx].days[d].exercises.push(ex) })
    setDlg(null)
    setFlash(ex.uid)
    window.setTimeout(() => setFlash(f => (f === ex.uid ? null : f)), 2400)
  }

  const runCopy = async (mode: 'day' | 'week', srcDay: number, t: CopyTarget) => {
    if (!draft || !week) return
    const src = week
    const apply = (b: PBlock) => {
      const tw = b.weeks[t.weekIdx]
      if (!tw) return
      if (mode === 'day') {
        const td = tw.days[t.dayIdx]
        if (td) replaceDay(b, td, src.days[srcDay].exercises)
      } else {
        src.days.forEach((sd, i) => { if (tw.days[i]) replaceDay(b, tw.days[i], sd.exercises) })
        tw.notes = src.notes
      }
    }
    if (t.block.id === draft.id) {
      const next = structuredClone(draft)
      apply(next)
      setDraft(next)
      if (await saveAndReload(next)) setDlg(null)
      return
    }
    const target = structuredClone(t.block)
    apply(target)
    if (await saveBlock(target, true)) {
      const skipped = mode === 'week' ? src.days.length - target.weeks[t.weekIdx].days.length : 0
      toast.success(`Kopirano u ${target.name}${skipped > 0 ? ` (bez ${skipped} dana kojih nema na odredištu)` : ''}`)
      setDlg(null)
    }
  }

  // fokus na dan u uređivaču
  useEffect(() => {
    if (view !== 'uredi' || focusDay == null) return
    const el = document.getElementById(`pl-day-${focusDay}`)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }, [view, focusDay])

  // ── prikaz ──
  if (loading && !draft) {
    return <div className="pl" ref={rootRef}><div className="os-empty" style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Loader2 size={20} className="os-spin" /></div></div>
  }
  if (!draft) {
    return (
      <div className="pl" ref={rootRef}>
        <div className="pl-empty">
          <p>{error ? `Greška: ${error}` : 'Lifter nema blokova. Napravi blok u klasičnom prikazu.'}</p>
          <button type="button" className="pl-btn" onClick={onClassic}>Klasični prikaz</button>
        </div>
      </div>
    )
  }

  const s = draft.settings
  const vol = week ? weekVolume(week) : null
  const deload = week ? isDeload(draft, week.number) : false
  const dayLabel = (d: number) => `D${d + 1} · ${week?.days[d]?.dayName ?? ''}`

  return (
    <div className="pl" ref={rootRef}>
      <PortalCtx.Provider value={portal}>
        {/* ── lifter i e1RM ── */}
        <div className="pl-lifter">
          <div className="pl-avatar">{initials(athlete.full_name)}</div>
          <div className="pl-lifter-name">
            <strong>{athlete.full_name}</strong>
            <span>{(athlete.role ?? 'lifter').toUpperCase()}</span>
          </div>
          <button type="button" className="pl-maxes" onClick={() => setDlg({ kind: 'settings' })} title="Postavke bloka: e1RM">
            {LIFTS.map(l => (
              <span key={l} className="pl-max">
                <b>{s.e1rm[l] != null ? <Num value={s.e1rm[l]!} locales="hr-HR" /> : '—'}</b>
                <small>{l} · KG</small>
              </span>
            ))}
          </button>
        </div>

        {/* ── traka bloka ── */}
        <div className="pl-bar">
          <button type="button" className="pl-bar-block" onClick={() => setDlg({ kind: 'blocks' })}>
            <span className="pl-bar-eye">Moji blokovi <ChevronDown size={11} /></span>
            <span className="pl-bar-name">{draft.name || 'Blok bez naziva'}</span>
          </button>
          <div className="pl-bar-actions">
            <button type="button" onClick={() => setDlg({ kind: 'copyBlock' })}>Kopiraj blok</button>
            <button type="button" onClick={() => setDlg({ kind: 'settings' })}>Postavke</button>
            <button type="button" onClick={() => setDlg({ kind: 'handbook' })}>Priručnik</button>
            <button type="button" className="pdf" onClick={() => openPdf()}>PDF <ExternalLink size={11} /></button>
            {view !== 'blok' && <button type="button" onClick={printWeek}>Ispis tjedna</button>}
            <button type="button" className="save" onClick={() => saveAndReload()} disabled={saving}>{saving ? 'Spremam…' : 'Spremi blok'}</button>
          </div>
        </div>

        {view === 'blok' && (
          <div className="pl-weeks">
            {draft.weeks.length === 0 && <div className="pl-empty"><p>Blok nema tjedana. Dodaj ih u klasičnom prikazu.</p><button type="button" className="pl-btn" onClick={onClassic}>Klasični prikaz</button></div>}
            {draft.weeks.map((w, i) => {
              const dl = isDeload(draft, w.number)
              return (
                <button key={w.weekId} type="button" className={'pl-week' + (i === weekIdx ? ' on' : '')} onClick={() => { setWeekIdx(i); setView('tjedan') }}>
                  <span className="pl-week-no">W{w.number}</span>
                  <span className="pl-week-t"><small>{dl ? 'Deload' : 'Tjedan'}</small>{w.number}. tjedan</span>
                  <span className="pl-week-sets"><b>{weekSets(w)}</b><small>serija</small><ChevronRight size={16} /></span>
                  <span className="pl-week-days">
                    {w.days.map((d, j) => <span key={d.workoutId}><b>D{j + 1}</b> {d.dayName}</span>)}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        {view !== 'blok' && week && vol && (
          <>
            <div className="pl-tabs">
              <button type="button" className="pl-tabs-back" onClick={() => setView('blok')}><ChevronLeft size={12} /> Svi tjedni</button>
              <div className="pl-tabs-list" role="tablist">
                {draft.weeks.map((w, i) => (
                  <button key={w.weekId} type="button" role="tab" aria-selected={i === weekIdx} className={'pl-tab' + (i === weekIdx ? ' on' : '')}
                    onClick={() => { setWeekIdx(i); setFocusDay(null) }}>
                    W{w.number}{isDeload(draft, w.number) ? ' · Deload' : ''}
                  </button>
                ))}
              </div>
              <div className="pl-tabs-tools">
                <button type="button" className="pl-btn sm" onClick={() => setDlg({ kind: 'copyWeek' })}>Kopiraj tjedan</button>
                <button type="button" className="pl-btn sm accent-line" onClick={() => { setFocusDay(null); setView(v => (v === 'uredi' ? 'tjedan' : 'uredi')) }}>
                  {view === 'uredi' ? <><Square size={10} fill="currentColor" /> Cijeli tjedan</> : 'Uredi serije'}
                </button>
              </div>
            </div>

            {view === 'tjedan' && (
              <>
                <div className="pl-volstrip">
                  <span className="pl-eyebrow">Tjedni volumen</span>
                  {LIFTS.map(l => {
                    const v = vol.lifts[l]
                    return (
                      <span key={l} className={'pl-vs' + (!deload && v.status !== 'u-rasponu' ? ' off' : '')}>
                        <small>{l}</small> <b>{v.sets}</b>{!deload && <span className="pl-vs-r"> / {WEEKLY_SETS[l].min}–{WEEKLY_SETS[l].max}</span>}
                      </span>
                    )
                  })}
                  <span className="pl-vs-gap" />
                  <span className="pl-vs-acc">Pomoćne <button type="button" onClick={() => setDlg({ kind: 'acc' })}>{vol.acc} <ChevronDown size={12} /></button></span>
                  <span className="pl-vs-total">Ukupno <b>{vol.total}</b> serija</span>
                </div>
                <div className="pl-cols">
                  {week.days.map((d, di) => (
                    <DayColumn key={d.workoutId} day={d} index={di} block={draft} flash={flash}
                      onOpen={() => { setFocusDay(di); setView('uredi') }}
                      onCopy={() => setDlg({ kind: 'copyDay', d: di })}
                      onAdd={() => setDlg({ kind: 'add', d: di, item: null })}
                      onRemove={e => removeExercise(di, e)}
                      onLevel={() => setDlg({ kind: 'fatigue' })} />
                  ))}
                  {week.days.length === 0 && <div className="pl-empty"><p>Tjedan nema dana. Dodaj ih u klasičnom prikazu.</p></div>}
                </div>
              </>
            )}

            {view === 'uredi' && (
              <div className="pl-edit">
                <div className="pl-edit-main">
                  {week.days.map((d, di) => (
                    <DayEditor key={d.workoutId} id={`pl-day-${di}`} block={draft} week={week} day={d} index={di} flash={flash}
                      moreOpen={!!moreOpen[d.workoutId]} onToggleMore={() => setMoreOpen(m => ({ ...m, [d.workoutId]: !m[d.workoutId] }))}
                      onCopy={() => setDlg({ kind: 'copyDay', d: di })}
                      onAdd={item => setDlg({ kind: 'add', d: di, item })}
                      onLevel={() => setDlg({ kind: 'fatigue' })}
                      onSettings={e => setDlg({ kind: 'exSettings', d: di, e })}
                      onRemove={e => removeExercise(di, e)}
                      onFormula={(e, r) => setDlg({ kind: 'formula', d: di, e, r })}
                      edit={(e, fn) => editEx(di, e, fn)} />
                  ))}
                </div>
                <aside className="pl-side">
                  <div className="pl-side-head">
                    <h3>Tjedni volumen</h3>
                    <span className={'pl-badge' + (deload ? ' deload' : '')}>{deload ? `Deload · W${week.number}` : `W${week.number}`}</span>
                  </div>
                  <div className="pl-eyebrow">Radne serije</div>
                  {LIFTS.map(l => <LiftCard key={l} lift={l} sets={vol.lifts[l].sets} days={vol.lifts[l].days} deload={deload} />)}
                  <button type="button" className="pl-acc-card" onClick={() => setDlg({ kind: 'acc' })}>
                    <span className="pl-chip-lift acc">ACC</span>
                    <span className="pl-acc-t"><b>Pomoćne</b><small>Po mišićnim skupinama</small></span>
                    <span className="pl-acc-n">{vol.acc}</span>
                    <ChevronRight size={14} />
                  </button>
                  <label className="pl-field">
                    <span className="pl-field-l">Bilješka tjedna</span>
                    <textarea className="pl-input" rows={3} placeholder="Što pratimo ovaj tjedan?" value={week.notes}
                      onChange={e => { const v = e.target.value; mutate(b => { b.weeks[weekIdx].notes = v }) }} />
                  </label>
                  <button type="button" className="pl-btn wide" onClick={() => setDlg({ kind: 'copyWeek' })}><Copy size={13} /> Kopiraj tjedan</button>
                </aside>
              </div>
            )}
          </>
        )}

        <div className={'pl-foot' + (dirty ? ' dirty' : '')}>
          {dirty ? <><span className="pl-dot" /> Nespremljene promjene · Klikni Spremi blok da ih spremiš.</> : 'Sve je spremljeno.'}
          <button type="button" className="pl-link" onClick={onClassic}>Klasični prikaz</button>
        </div>

        {/* ispis odabranog tjedna */}
        {week && <PrintWeek block={draft} week={week} athleteName={athlete.full_name} />}

        {/* ── prozori ── */}
        {dlg?.kind === 'blocks' && <BlocksDialog blocks={blocks} currentId={draft.id} athleteName={athlete.full_name} onPick={switchBlock} onClose={() => setDlg(null)} />}
        {dlg?.kind === 'copyBlock' && <CopyBlockDialog defaultName={`${draft.name} · Kopija ${blocks.filter(b => b.name.startsWith(`${draft.name} · Kopija`)).length + 1}`} weeks={draft.weeks.length} busy={busy} onConfirm={copyBlock} onClose={() => setDlg(null)} />}
        {dlg?.kind === 'settings' && (
          <BlockSettingsDialog block={draft} athleteName={athlete.full_name} onClose={() => setDlg(null)}
            onApply={(name, settings) => { mutate(b => { b.name = name; b.settings = settings }); setDlg(null) }} />
        )}
        {dlg?.kind === 'handbook' && <HandbookDialog onOpenPdf={openPdf} onClose={() => setDlg(null)} />}
        {dlg?.kind === 'fatigue' && <FatigueInfoDialog onClose={() => setDlg(null)} />}
        {dlg?.kind === 'acc' && week && (
          <AccDialog weekNumber={week.number} byGroup={accByGroup(week)} onClose={() => setDlg(null)}
            names={week.days.flatMap(d => d.exercises).reduce((m, e) => {
              if (volumeGroup(e.item.group) === 'ACC' && !(m[e.item.group] ?? []).includes(e.item.name)) m[e.item.group] = [...(m[e.item.group] ?? []), e.item.name]
              return m
            }, {} as Partial<Record<GroupId, string[]>>)} />
        )}
        {dlg?.kind === 'exSettings' && week?.days[dlg.d]?.exercises[dlg.e] && (
          <ExerciseSettingsDialog ex={week.days[dlg.d].exercises[dlg.e]} settings={s} dbExercises={dbExercises} onClose={() => setDlg(null)}
            onRemove={() => removeExercise(dlg.d, dlg.e)}
            onApply={next => { editEx(dlg.d, dlg.e, ex => Object.assign(ex, next)); setDlg(null) }} />
        )}
        {dlg?.kind === 'formula' && week?.days[dlg.d]?.exercises[dlg.e]?.rows[dlg.r] && (
          <FormulaDialog ex={week.days[dlg.d].exercises[dlg.e]} index={dlg.r} settings={s} onClose={() => setDlg(null)}
            onApply={row => { editEx(dlg.d, dlg.e, ex => { ex.rows[dlg.r] = row }); setDlg(null) }} />
        )}
        {dlg?.kind === 'add' && week?.days[dlg.d] && (() => {
          const sg = suggestionsFor(draft, week, week.days[dlg.d])
          return (
            <AddExerciseDialog dayLabel={week.days[dlg.d].dayName} initial={dlg.item} nextLifts={sg.next?.lifts ?? []} nextWhen={sg.next?.when ?? null}
              dbExercises={dbExercises} settings={s} onClose={() => setDlg(null)} onAdd={ex => addExercise(dlg.d, ex)} />
          )
        })()}
        {(dlg?.kind === 'copyDay' || dlg?.kind === 'copyWeek') && week && (
          <CopyTargetDialog mode={dlg.kind === 'copyDay' ? 'day' : 'week'} blocks={blocks} current={draft} athleteName={athlete.full_name}
            sourceLabel={`${draft.name} / W${week.number}${dlg.kind === 'copyDay' ? ` / ${dayLabel(dlg.d)}` : ''}`}
            initialWeek={Math.min(weekIdx + 1, draft.weeks.length - 1)} initialDay={dlg.kind === 'copyDay' ? dlg.d : 0}
            loadTarget={id => loadBlock(supabase, id, maxes)}
            onConfirm={t => runCopy(dlg.kind === 'copyDay' ? 'day' : 'week', dlg.kind === 'copyDay' ? dlg.d : 0, t)}
            onClose={() => setDlg(null)} />
        )}
      </PortalCtx.Provider>
    </div>
  )
}

// ── tjedni prikaz: stupac dana ────────────────────────────────────

function DayColumn({ day, index, block, flash, onOpen, onCopy, onAdd, onRemove, onLevel }: {
  day: PDay; index: number; block: PBlock; flash: string | null
  onOpen: () => void; onCopy: () => void; onAdd: () => void; onRemove: (e: number) => void; onLevel: () => void
}) {
  const locked = dayLocked(day)
  return (
    <section className="pl-col" aria-label={`D${index + 1} ${day.dayName}`}>
      <header className="pl-col-head">
        <button type="button" className="pl-col-t" onClick={onOpen} title="Uredi serije dana">
          <span className="pl-dno">D{index + 1}</span> {day.dayName}
        </button>
        <button type="button" className="pl-col-sets" onClick={onOpen}>{daySets(day)} serija <ArrowUpRight size={11} /></button>
        <button type="button" className="pl-icon" onClick={onCopy} aria-label="Kopiraj dan" title="Kopiraj dan"><Copy size={13} /></button>
      </header>
      <table className="pl-mini">
        <thead><tr><th>Serija</th><th>Pon.</th><th>RPE</th><th>Kg</th><th>e1RM</th></tr></thead>
        {day.exercises.map((ex, ei) => {
          const res = resolveExercise(ex, block.settings)
          const labels = rowLabels(ex.rows, ex.method)
          return (
            <tbody key={ex.uid} className={'pl-mini-ex' + (flash === ex.uid ? ' flash' : '') + (ex.priority === 'pomocna' ? ' acc' : '')}>
              <tr className="pl-mini-h">
                <th colSpan={5}>
                  <span className="pl-mini-name">{ex.item.name}</span>
                  <span className="pl-mini-pri">{PRIORITIES.find(p => p.id === ex.priority)?.label}</span>
                  <LevelBadge level={ex.level} onClick={onLevel} />
                  {ex.locked
                    ? <Lock size={12} className="pl-lock" aria-label="Započeto" />
                    : <button type="button" className="pl-icon danger" onClick={() => onRemove(ei)} aria-label={`Ukloni ${ex.item.name}`}><Trash2 size={12} /></button>}
                </th>
              </tr>
              {ex.rows.map((r, ri) => (
                <tr key={ri}>
                  <td>{labels[ri]}</td>
                  <td>{r.reps ?? '–'}</td>
                  <td>{r.rpe != null ? numText(r.rpe) : '–'}</td>
                  <td className={res[ri]?.auto ? 'auto' : ''}>{kgText(res[ri]?.kg)}</td>
                  <td className="e1">{res[ri]?.e1rm != null ? kgText(res[ri].e1rm) : '–'}</td>
                </tr>
              ))}
            </tbody>
          )
        })}
      </table>
      {day.exercises.length === 0 && <p className="pl-muted pad">Nema vježbi. Klikni „Dodaj vježbu”.</p>}
      {!locked && <button type="button" className="pl-add" onClick={onAdd}><Plus size={13} /> Dodaj vježbu</button>}
    </section>
  )
}

// ── uređivač dana ─────────────────────────────────────────────────

function DayEditor({ id, block, week, day, index, flash, moreOpen, onToggleMore, onCopy, onAdd, onLevel, onSettings, onRemove, onFormula, edit }: {
  id: string; block: PBlock; week: PWeek; day: PDay; index: number; flash: string | null
  moreOpen: boolean; onToggleMore: () => void
  onCopy: () => void; onAdd: (item: CatalogItem | null) => void; onLevel: () => void
  onSettings: (e: number) => void; onRemove: (e: number) => void; onFormula: (e: number, r: number) => void
  edit: (e: number, fn: (ex: PExercise) => void) => void
}) {
  const sg = suggestionsFor(block, week, day)
  const locked = day.locked
  const sugCard = (x: ReturnType<typeof suggestionsFor>['picks'][number]) => (
    <button key={x.group} type="button" className="pl-sug" onClick={() => onAdd(x.item)} disabled={locked}>
      <span className="pl-eyebrow">{groupLabel(x.group)}</span>
      <span className="pl-sug-name"><Plus size={12} /> {x.item.name}</span>
      <span className="pl-sug-meta"><LevelBadge level={x.item.level} /> <span>{x.item.muscles}</span></span>
      {x.overlap.length > 0 && sg.next && <span className="pl-overlap"><ArrowUpRight size={12} />{x.overlap.join(' · ')} · {sg.next.when.toLowerCase()}</span>}
    </button>
  )
  return (
    <section className="pl-day" id={id}>
      <header className="pl-day-head">
        <h2><span className="pl-dno">D{index + 1}</span> {day.dayName}</h2>
        {locked && <span className="pl-badge"><Lock size={11} /> Završen</span>}
        <span className="pl-day-sets">{daySets(day)} serija</span>
        <button type="button" className="pl-icon box" onClick={onCopy} aria-label="Kopiraj dan" title="Kopiraj dan"><Copy size={14} /></button>
      </header>

      {day.exercises.map((ex, ei) => (
        <ExerciseCard key={ex.uid} block={block} day={day} ex={ex} flash={flash === ex.uid}
          onLevel={onLevel} onSettings={() => onSettings(ei)} onRemove={() => onRemove(ei)} onFormula={r => onFormula(ei, r)}
          edit={fn => edit(ei, fn)} />
      ))}
      {day.exercises.length === 0 && <p className="pl-muted pad">Nema vježbi. Dodaj vježbu ili odaberi prijedlog ispod.</p>}

      {!locked && <button type="button" className="pl-add big" onClick={() => onAdd(null)}><Plus size={14} /> Dodaj vježbu</button>}

      <div className="pl-sugs">
        <div className="pl-sugs-head">
          <span className="pl-eyebrow">ACC prijedlozi · <button type="button" className="pl-link" onClick={onLevel}>Kako čitati levele?</button></span>
          <span className="pl-sugs-next">{sg.next ? `${sg.next.when} — ${sg.next.lifts.join(' · ')}` : 'Bez SBD treninga u iduća 3 dana'}</span>
        </div>
        <div className="pl-sugs-grid">{sg.picks.map(sugCard)}</div>
        {sg.rest.length > 0 && (
          <>
            <button type="button" className="pl-more" aria-expanded={moreOpen} onClick={onToggleMore}>
              <ChevronRight size={12} className={moreOpen ? 'rot' : ''} /> Ostale skupine ({sg.rest.length})
            </button>
            <Collapse open={moreOpen}><div className="pl-sugs-grid">{sg.rest.map(sugCard)}</div></Collapse>
          </>
        )}
      </div>
    </section>
  )
}

// ── kartica vježbe sa serijama ────────────────────────────────────

function ExerciseCard({ block, day, ex, flash, onLevel, onSettings, onRemove, onFormula, edit }: {
  block: PBlock; day: PDay; ex: PExercise; flash: boolean
  onLevel: () => void; onSettings: () => void; onRemove: () => void; onFormula: (r: number) => void
  edit: (fn: (ex: PExercise) => void) => void
}) {
  const res: ResolvedSet[] = resolveExercise(ex, block.settings)
  const lift = liftOf(ex)
  const flat = ex.method === 'flat'
  const impact = impactOf(block, day, ex)
  const lock = ex.locked
  let t = 0; let b = 0
  const serial = ex.rows.map(r => (flat ? `Radna ${++t}` : r.kind === 'top' ? `Top set ${++t}` : `Back-off ${++b}`))

  const setRow = (i: number, patch: Partial<SetRow>) => edit(e => { e.rows[i] = { ...e.rows[i], ...patch } })
  const commitKg = (i: number, text: string) => {
    const v = parseNum(text)
    if (v == null) setRow(i, { kg: null, manual: flat })
    else if (v !== res[i]?.kg || !res[i]?.auto) setRow(i, { kg: v, manual: true })
  }
  const addRow = () => edit(e => {
    const last = e.rows[e.rows.length - 1]
    if (flat) e.rows.push(last ? { ...last, f: null } : { kind: 'top', reps: 10, rpe: 8, kg: null, manual: true, f: null })
    else e.rows.push({ kind: 'backoff', reps: last?.reps ?? 5, rpe: null, kg: null, manual: false, f: null })
  })
  const canRemoveRow = (i: number) => ex.rows.length > 1 && (flat || ex.rows[i].kind !== 'top' || ex.rows.filter(r => r.kind === 'top').length > 1)

  return (
    <article className={'pl-ex' + (flash ? ' flash' : '') + (lock ? ' locked' : '')}>
      <div className="pl-ex-head">
        <div className="pl-ex-name">
          <h3>{ex.item.name}</h3>
          <span>{lift ?? groupLabel(ex.item.group)} · {METHOD_LABEL[ex.method]}</span>
        </div>
        <div className="pl-ex-meta">
          <div><span className="pl-eyebrow">Mišići</span><b>{ex.item.muscles}</b></div>
          <div><span className="pl-eyebrow">Zamor</span><LevelBadge level={ex.level} full onClick={onLevel} /></div>
          {lift && (ex.method === 'fixed'
            ? <div><span className="pl-eyebrow">Pad od top seta</span><b className="num">{numText(ex.drop)} %</b></div>
            : <div><span className="pl-eyebrow">Koeficijent K</span><b className="num">{fmtFactor(ex.k)}</b>{flat && <small>neaktivan</small>}</div>)}
          <div><span className="pl-eyebrow">Mogući utjecaj{impact.when ? ` · ${impact.when}` : ''}</span><b className={impact.hit ? 'hit' : 'dim'}>{impact.text}</b></div>
        </div>
        <div className="pl-ex-tools">
          {lock && <span className="pl-badge"><Lock size={11} /> Započeto</span>}
          <button type="button" className="pl-icon" onClick={onSettings} disabled={lock} aria-label="Postavke vježbe" title="Postavke vježbe"><MoreHorizontal size={16} /></button>
          <button type="button" className="pl-icon danger" onClick={onRemove} disabled={lock} aria-label="Ukloni vježbu" title="Ukloni vježbu"><Trash2 size={14} /></button>
        </div>
      </div>

      <div className="pl-sets-wrap">
        <table className="pl-sets">
          <thead>
            <tr><th>#</th><th>Prioritet</th><th>Serija</th><th>Pon.</th><th>RPE</th><th>Kg</th><th aria-label="Vrati izračun" /><th>e1RM</th><th>Formula</th><th aria-label="Ukloni" /></tr>
          </thead>
          <tbody>
            {ex.rows.map((r, i) => {
              const rs = res[i]
              const isBo = r.kind === 'backoff'
              // ravne serije su ručni unos: ↺ tamo samo makne vlastitu formulu
              const custom = flat ? !!r.f : (isManual(r) || !!r.f)
              return (
                <tr key={i}>
                  <td className="n">{i + 1}</td>
                  <td>
                    <select className="pl-cell sel" value={ex.priority} disabled={lock} aria-label="Prioritet vježbe"
                      onChange={e => { const p = e.target.value as Priority; edit(x => { x.priority = p }) }}>
                      {PRIORITIES.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </select>
                  </td>
                  <td>
                    {!lift && flat ? <span className="pl-serial">{serial[i]}</span> : (
                      <span className="pl-serial">
                        <button type="button" role="switch" aria-checked={isBo} aria-label={serial[i]}
                          className={'pl-toggle' + (flat ? ' grey' : isBo ? ' bo' : ' top')}
                          disabled={lock || flat || (!isBo && !canMakeBackoff(ex.rows, i))}
                          title={flat ? 'Ravne serije: metodu mijenjaš pod •••' : isBo ? 'Pretvori u top set' : 'Pretvori u back-off'}
                          onClick={() => setRow(i, isBo ? { kind: 'top', rpe: r.rpe ?? 8 } : { kind: 'backoff', rpe: null })}>
                          <span />
                        </button>
                        <small>{serial[i]}</small>
                      </span>
                    )}
                  </td>
                  <td><CellInput value={r.reps != null ? String(r.reps) : ''} disabled={lock} label="Ponavljanja"
                    onCommit={v => { const n = parseNum(v); setRow(i, { reps: n != null && n >= 1 ? Math.round(n) : null }) }} /></td>
                  <td><CellInput value={numText(r.rpe)} placeholder="—" disabled={lock} label="RPE"
                    onCommit={v => { const n = parseNum(v); setRow(i, { rpe: n != null && n >= 1 && n <= 10 ? Math.round(n * 2) / 2 : null }) }} /></td>
                  <td><CellInput value={rs?.kg != null ? numText(rs.kg) : ''} placeholder="—" disabled={lock} label="Kilaža" className={rs?.auto ? 'auto' : ''}
                    onCommit={v => commitKg(i, v)} /></td>
                  <td>
                    <button type="button" className="pl-icon reset" disabled={lock || !custom} aria-label="Vrati izračun" title="Vrati izračun (makni ručnu kilažu i formulu)"
                      onClick={() => setRow(i, flat ? { f: null, manual: true } : { kg: null, manual: false, f: null })}><RotateCcw size={12} /></button>
                  </td>
                  <td className="e1">{rs?.e1rm != null ? kgText(rs.e1rm) : '–'}</td>
                  <td>
                    <button type="button" className="pl-formula" disabled={lock} onClick={() => onFormula(i)} title="Izmijeni formulu serije">
                      <span>{rs?.formula ?? '—'}</span><Pencil size={11} aria-hidden />
                    </button>
                  </td>
                  <td>
                    <button type="button" className="pl-icon" disabled={lock || !canRemoveRow(i)} aria-label={`Ukloni seriju ${i + 1}`}
                      onClick={() => edit(e => { e.rows.splice(i, 1) })}><X size={13} /></button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="pl-ex-foot">
        {!lock && <button type="button" className="pl-add-row" onClick={addRow}><Plus size={12} /> {flat ? 'Dodaj seriju' : 'Dodaj back-off'}</button>}
        <span className="pl-legend">T = top set · BO = back-off · Klikni formulu za izmjenu</span>
      </div>
    </article>
  )
}

/** Polje u tablici: tekst se drži dok je fokusirano, promjena ide na blur ili Enter. */
function CellInput({ value, onCommit, placeholder, disabled, label, className }: {
  value: string; onCommit: (v: string) => void; placeholder?: string; disabled?: boolean; label: string; className?: string
}) {
  const [text, setText] = useState<string | null>(null)
  // blur čita ref, ne state: brzo tipkanje pa Tab ne smije izgubiti zadnju vrijednost
  const live = useRef<string | null>(null)
  const cancel = useRef(false)
  return (
    <input className={'pl-cell' + (className ? ` ${className}` : '')} inputMode="decimal" aria-label={label} disabled={disabled}
      value={text ?? value} placeholder={placeholder}
      onFocus={e => { cancel.current = false; live.current = value; setText(value); e.currentTarget.select() }}
      onChange={e => { live.current = e.target.value; setText(e.target.value) }}
      onBlur={() => { const t = live.current; live.current = null; setText(null); if (!cancel.current && t != null && t !== value) onCommit(t) }}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') { cancel.current = true; e.currentTarget.blur() }
      }} />
  )
}

// ── kartica lifta u bočnom volumenu ───────────────────────────────

function LiftCard({ lift, sets, days, deload }: { lift: Lift; sets: number; days: number; deload: boolean }) {
  const r = WEEKLY_SETS[lift]
  const scale = Math.max(r.max * 1.3, sets + 1)
  const pct = (n: number) => `${Math.min(100, (n / scale) * 100)}%`
  const st = rangeStatus(sets, r)
  return (
    <div className={`pl-lift ${lift.toLowerCase()}`}>
      <div className="pl-lift-top">
        <span className={`pl-chip-lift ${lift.toLowerCase()}`}>{lift}</span>
        <span className="pl-lift-t"><b>{LIFT_NAME[lift]}</b><small>{days}× tjedno</small></span>
        <span className="pl-lift-n"><Num value={sets} /></span>
      </div>
      <div className="pl-lift-bar" aria-hidden>
        {!deload && <span className="zone" style={{ left: pct(r.min), width: `calc(${pct(r.max)} - ${pct(r.min)})` }} />}
        <span className="fill" style={{ width: pct(sets) }} />
        <span className="dot" style={{ left: pct(sets) }} />
        {!deload && <span className="tick" style={{ left: pct(r.max) }} />}
      </div>
      <div className="pl-lift-foot">
        {deload ? <span>Deload · bez raspona</span> : <>
          <span>Cilj {r.min}–{r.max}</span>
          <span className={'st ' + st}>{st === 'u-rasponu' ? '✓ U rasponu' : st === 'ispod' ? `Nedostaje ${r.min - sets}` : `${sets - r.max} iznad raspona`}</span>
        </>}
      </div>
    </div>
  )
}

// ── ispis tjedna ──────────────────────────────────────────────────

function PrintWeek({ block, week, athleteName }: { block: PBlock; week: PWeek; athleteName: string }) {
  return (
    <div className="pl-print" aria-hidden>
      <h1>{athleteName} · {block.name}</h1>
      <h2>W{week.number}{isDeload(block, week.number) ? ' · Deload' : ''}</h2>
      {week.notes && <p className="note">{week.notes}</p>}
      {week.days.map((d, di) => (
        <div key={d.workoutId} className="day">
          <h3>D{di + 1} · {d.dayName} <small>{d.date.split('-').reverse().join('.')}.</small></h3>
          <table>
            <thead><tr><th>Vježba</th><th>Serija</th><th>Pon.</th><th>RPE</th><th>Kg</th></tr></thead>
            <tbody>
              {d.exercises.flatMap(ex => {
                const res = resolveExercise(ex, block.settings)
                const labels = rowLabels(ex.rows, ex.method)
                return ex.rows.map((r, i) => (
                  <tr key={`${ex.uid}-${i}`} className={i === 0 ? 'first' : ''}>
                    <td>{i === 0 ? ex.item.name : ''}</td>
                    <td>{labels[i]}</td>
                    <td>{r.reps ?? ''}</td>
                    <td>{r.rpe != null ? numText(r.rpe) : ''}</td>
                    <td>{kgText(res[i]?.kg)}</td>
                  </tr>
                ))
              })}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}

export default BlockPlanner
