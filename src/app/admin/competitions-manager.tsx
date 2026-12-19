'use client'
// ── Competitions Manager za Admin Panel ───────────────────────────
// Dodaj ovu komponentu u admin/page.tsx i renderaj je unutar dashboarda
// kao zasebni tab ili sekcija

import { confirmDialog } from '@/components/ui/confirm'
import { useState, useEffect } from 'react'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { Plus, Trash2, Check, Loader2, ChevronDown, Users, Trophy, Calendar, MapPin, X, Edit3 } from 'lucide-react'
import { clickable } from '@/lib/a11y'
import { DateField } from '@/components/ui/date-field'

const supabase = createClient()

type AthleteStat = {
  id: string
  name: string
  nickname: string | null
  category: string
  img: string | null
}

type CompetitionAthlete = {
  athlete_id: string
  result_squat: number | null
  result_bench: number | null
  result_deadlift: number | null
  result_total: number | null
  result_place: number | null
  result_notes: string | null
}

type Competition = {
  id: string
  name: string
  date: string
  location: string | null
  status: 'announced' | 'ongoing' | 'completed'
  description: string | null
  comp_athletes?: CompetitionAthlete[]
}

export function CompetitionsManager() {
  const [competitions, setCompetitions] = useState<Competition[]>([])
  const [allAthletes, setAllAthletes] = useState<AthleteStat[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editingComp, setEditingComp] = useState<Competition | null>(null)
  const [showNewForm, setShowNewForm] = useState(false)
  const [expandedComp, setExpandedComp] = useState<string | null>(null)

  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'name-asc' | 'name-desc'>('date-desc')

  const [newComp, setNewComp] = useState({
    name: '', date: '', location: '', status: 'announced' as Competition['status'], description: ''
  })

  useEffect(() => { loadAll() }, [])

  const loadAll = async () => {
    setLoading(true)
    const [{ data: comps }, { data: athletes }] = await Promise.all([
      supabase.from('competitions').select('*').order('date', { ascending: true }),
      supabase.from('lwlup_members').select('id, name, nickname, category, img').eq('is_active', true).order('display_order'),
    ])
    setAllAthletes(athletes ?? [])

    // Load comp athletes
    const withAthletes = await Promise.all((comps ?? []).map(async (c) => {
      const { data: ca } = await supabase.from('competition_athletes').select('athlete_id, result_squat, result_bench, result_deadlift, result_total, result_place, result_notes').eq('competition_id', c.id)
      return { ...c, comp_athletes: ca ?? [] }
    }))
    setCompetitions(withAthletes as Competition[])
    setLoading(false)
  }

  const createComp = async () => {
    if (!newComp.name || !newComp.date) return
    setSaving(true)
    const { data } = await supabase.from('competitions').insert({
      name: newComp.name, date: newComp.date,
      location: newComp.location || null,
      status: newComp.status,
      description: newComp.description || null,
    }).select('*').single()
    if (data) {
      setCompetitions(c => [...c, { ...data, comp_athletes: [] }])
      setNewComp({ name: '', date: '', location: '', status: 'announced', description: '' })
      setShowNewForm(false)
    }
    setSaving(false)
  }

  const updateComp = async (id: string, data: Partial<Competition>) => {
    await supabase.from('competitions').update(data).eq('id', id)
    setCompetitions(c => c.map(x => x.id === id ? { ...x, ...data } : x))
  }

  const deleteComp = async (id: string) => {
    if (!(await confirmDialog({ title: 'Obrisati natjecanje?', description: 'Briše se zajedno sa svim lifterima prijavljenima na njega.', confirmLabel: 'Obriši', destructive: true }))) return
    await supabase.from('competitions').delete().eq('id', id)
    setCompetitions(c => c.filter(x => x.id !== id))
  }

  const toggleAthlete = async (compId: string, athleteId: string) => {
    const comp = competitions.find(c => c.id === compId)
    const isOn = comp?.comp_athletes?.some(ca => ca.athlete_id === athleteId)
    if (isOn) {
      await supabase.from('competition_athletes').delete().eq('competition_id', compId).eq('athlete_id', athleteId)
      setCompetitions(c => c.map(x => x.id === compId ? { ...x, comp_athletes: x.comp_athletes?.filter(ca => ca.athlete_id !== athleteId) } : x))
    } else {
      const { data } = await supabase.from('competition_athletes').insert({ competition_id: compId, athlete_id: athleteId }).select('*').single()
      if (data) setCompetitions(c => c.map(x => x.id === compId ? { ...x, comp_athletes: [...(x.comp_athletes ?? []), data] } : x))
    }
  }

  const updateResult = async (compId: string, athleteId: string, field: string, value: string) => {
    const numVal = value ? Number(value) : null
    await supabase.from('competition_athletes').update({ [field]: numVal }).eq('competition_id', compId).eq('athlete_id', athleteId)
    setCompetitions(c => c.map(x => x.id === compId ? { ...x, comp_athletes: x.comp_athletes?.map(ca => ca.athlete_id === athleteId ? { ...ca, [field]: numVal } : ca) } : x))
  }

  const STATUS_LABELS = { announced: 'NAJAVLJENO', ongoing: 'U TIJEKU', completed: 'ZAVRŠENO' }
  const STATUS_COLORS = { announced: 'var(--accent)', ongoing: 'var(--t-ok)', completed: 'var(--text-faint)' }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '60px 0', color: 'rgba(255,255,255,0.55)' }}>
      <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
      <span style={{ fontSize: '0.75rem', letterSpacing: '0.2em' }}>UČITAVANJE...</span>
    </div>
  )

  return (
    <div>
      {/* Header */}
      <div className="cm-top">
        <div className="seg" role="group" aria-label="Poredaj natjecanja">
          {([
            ['date-desc', 'Datum ↓'],
            ['date-asc',  'Datum ↑'],
            ['name-asc',  'A → Z'],
            ['name-desc', 'Z → A'],
          ] as [string, string][]).map(([v, label]) => (
            <button key={v} className={sortBy === v ? 'on' : ''} aria-pressed={sortBy === v} onClick={() => setSortBy(v as any)}>{label}</button>
          ))}
        </div>
        <button onClick={() => setShowNewForm(!showNewForm)} className={'btn-a' + (showNewForm ? '' : ' primary')}>
          {showNewForm ? <X size={14} /> : <Plus size={14} />}{showNewForm ? 'Odustani' : 'Novo natjecanje'}
        </button>
      </div>

      {/* New competition form */}
      {showNewForm && (
        <div className="card os-fade" style={{ marginBottom: '16px' }}>
          <div className="card-head"><span className="t">Novo natjecanje</span></div>
          <div className="comp-new-form-grid" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '12px', marginBottom: '14px' }}>
            {[
              { key: 'name', placeholder: 'Naziv natjecanja', label: 'Naziv *' },
              { key: 'date', placeholder: '', label: 'Datum *', type: 'date' },
              { key: 'location', placeholder: 'Zagreb, Hrvatska', label: 'Lokacija' },
            ].map(f => (
              <label key={f.key} className="tp-field">
                <span className="tp-label">{f.label}</span>
                {f.type === 'date'
                  ? <DateField value={(newComp as any)[f.key]} onChange={v => setNewComp(x => ({ ...x, [f.key]: v }))} />
                  : <input type={f.type ?? 'text'} value={(newComp as any)[f.key]} onChange={e => setNewComp(x => ({ ...x, [f.key]: e.target.value }))} placeholder={f.placeholder} />}
              </label>
            ))}
          </div>
          <div className="tp-field" style={{ alignItems: 'flex-start', marginBottom: '14px' }}>
            <span className="tp-label">Status</span>
            <div className="seg" role="group" aria-label="Status">
              {(['announced','ongoing','completed'] as Competition['status'][]).map(st => (
                <button key={st} className={newComp.status === st ? 'on' : ''} aria-pressed={newComp.status === st} onClick={() => setNewComp(x => ({ ...x, status: st }))}>{STATUS_LABELS[st]}</button>
              ))}
            </div>
          </div>
          <label className="tp-field" style={{ marginBottom: '16px' }}>
            <span className="tp-label">Opis</span>
            <textarea className="te-text" rows={3} value={newComp.description} onChange={e => setNewComp(x => ({ ...x, description: e.target.value }))} placeholder="Kratki opis natjecanja..." />
          </label>
          <button onClick={createComp} disabled={!newComp.name || !newComp.date || saving} className="btn-a primary">
            {saving ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Plus size={14} />} Kreiraj natjecanje
          </button>
        </div>
      )}

      {/* Competitions list */}
      <style>{`
        @keyframes compIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
        .comp-card-anim { animation: compIn 0.32s cubic-bezier(0.22,1,0.36,1) backwards; }
        .comp-athlete-anim { animation: compIn 0.3s cubic-bezier(0.22,1,0.36,1) backwards; }
        /* hide number spinners so result fields have room for the numbers */
        .comp-results-grid input::-webkit-outer-spin-button,
        .comp-results-grid input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        .comp-results-grid input { -moz-appearance: textfield; }
        @media (max-width: 600px) {
          .comp-header-row { padding: 12px !important; flex-direction: column !important; align-items: flex-start !important; gap: 10px !important; }
          .comp-info-block { width: 100%; }
          .comp-actions-block { width: 100%; display: flex !important; flex-wrap: wrap; gap: 8px; }
          .comp-athletes-grid { grid-template-columns: 1fr !important; }
          .comp-results-grid { grid-template-columns: repeat(5, 1fr) !important; }
          .comp-new-form-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>

      {competitions.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)', border: '1px dashed var(--border-strong)', borderRadius: 'var(--t-r)', fontSize: '0.84rem' }}>
          Nema natjecanja. Klikni „Novo natjecanje”.
        </div>
      ) : [...competitions].sort((a, b) => {
          if (sortBy === 'name-asc')  return a.name.localeCompare(b.name)
          if (sortBy === 'name-desc') return b.name.localeCompare(a.name)
          if (sortBy === 'date-asc')  return a.date.localeCompare(b.date)
          return b.date.localeCompare(a.date)
        }).map(comp => {
        const isExpanded = expandedComp === comp.id
        const athleteIds = new Set(comp.comp_athletes?.map(ca => ca.athlete_id) ?? [])

        return (
          <div key={comp.id} className="comp-card-anim os-panel cm-card">
            {/* Header row */}
            <div className="comp-header-row" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px', flexWrap: 'wrap' }}>
              <div className="comp-info-block" style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
                  <div style={{ width: '7px', height: '7px', borderRadius: '50%', background: STATUS_COLORS[comp.status], flexShrink: 0 }} />
                  <span className="cm-name">{comp.name}</span>
                  <span className="tp-label">{STATUS_LABELS[comp.status]}</span>
                </div>
                <div className="comp-meta-row" style={{ display: 'flex', gap: '12px', paddingLeft: '15px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}><Calendar size={11} />{comp.date}</span>
                  {comp.location && <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}><MapPin size={11} />{comp.location}</span>}
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}><Users size={11} />{athleteIds.size} lifera</span>
                </div>
              </div>

              {/* Actions row */}
              <div className="comp-actions-block" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                {/* Status quick-change */}
                <select value={comp.status} onChange={e => updateComp(comp.id, { status: e.target.value as Competition['status'] })}
                  aria-label={`Status: ${comp.name}`} className="cm-ctl">
                  <option value="announced">NAJAVLJENO</option>
                  <option value="ongoing">U TIJEKU</option>
                  <option value="completed">ZAVRŠENO</option>
                </select>

                <button onClick={() => setExpandedComp(isExpanded ? null : comp.id)} aria-expanded={isExpanded} className={'cm-ctl' + (isExpanded ? ' on' : '')}>
                  <Users size={13} /> Lifteri
                  <ChevronDown size={13} style={{ transform: isExpanded ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                </button>

                <button onClick={() => deleteComp(comp.id)} className="icon-sm danger" aria-label={`Obriši ${comp.name}`}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            {/* Athletes checkboxes + results */}
            {isExpanded && (
              <div style={{ borderTop: '1px solid var(--border)', background: 'var(--well-bg)', padding: '20px', animation: 'fadeUp 0.25s ease' }}>
                <div style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.18em', color: 'var(--text-muted)', marginBottom: '14px' }}>
                  ODABERI LIFERE {comp.status === 'completed' && '— UNESI REZULTATE'}
                </div>
                <div className="comp-athletes-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '10px' }}>
                  {allAthletes.map((athlete, ai) => {
                    const isSelected = athleteIds.has(athlete.id)
                    const compAthlete = comp.comp_athletes?.find(ca => ca.athlete_id === athlete.id)

                    return (
                      <div key={athlete.id} className="comp-athlete-anim" style={{ border: `1px solid ${isSelected ? 'var(--tp-edge-now)' : 'var(--border)'}`, borderRadius: 'var(--t-r)', background: isSelected ? 'var(--accent-soft)' : 'transparent', transition: 'all 0.2s', animationDelay: `${Math.min(ai * 0.03, 0.4)}s` }}>
                        {/* Athlete row */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', cursor: 'pointer' }}
                          {...clickable(() => toggleAthlete(comp.id, athlete.id), { label: athlete.name ?? 'Sportaš', pressed: isSelected })}>
                          <div className={'checkbox' + (isSelected ? ' on' : '')}>
                            {isSelected && <Check size={14} />}
                          </div>
                          <div style={{ width: '32px', height: '32px', borderRadius: '50%', overflow: 'hidden', flexShrink: 0, background: 'var(--surface-hi)', position: 'relative' }}>
                            <Image src={athlete.img ?? '/slike/placeholder-athlete.jpg'} alt={athlete.name}
                              fill sizes="32px" style={{ objectFit: 'cover', filter: 'grayscale(0.4)' }} loading="lazy" />
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fff', fontFamily: 'var(--fm)' }}>{athlete.name}</div>
                            <div style={{ fontSize: '0.58rem', color: 'rgba(255,255,255,0.55)', letterSpacing: '0.1em' }}>{athlete.category}</div>
                          </div>
                        </div>

                        {/* Results inputs (only if selected and comp is completed) */}
                        {isSelected && comp.status === 'completed' && (
                          <div style={{ padding: '0 14px 12px', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '10px' }}>
                            <div className="comp-results-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '7px' }}>
                              {[
                                { key: 'result_squat', label: 'SQ' },
                                { key: 'result_bench', label: 'BP' },
                                { key: 'result_deadlift', label: 'DL' },
                                { key: 'result_total', label: 'TOT' },
                                { key: 'result_place', label: '#' },
                              ].map(f => (
                                <div key={f.key}>
                                  <div style={{ fontSize: '0.5rem', color: 'rgba(255,255,255,0.55)', letterSpacing: '0.2em', marginBottom: '5px', textAlign: 'center', fontFamily: 'var(--fm)' }}>{f.label}</div>
                                  <input
                                    type="number"
                                    defaultValue={(compAthlete as any)?.[f.key] ?? ''}
                                    onBlur={e => updateResult(comp.id, athlete.id, f.key, e.target.value)}
                                    style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 'var(--t-r-sm)', color: '#fff', padding: '9px 8px', fontSize: '0.92rem', fontWeight: 700, outline: 'none', fontFamily: 'var(--fd)', textAlign: 'center', boxSizing: 'border-box' }}
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}