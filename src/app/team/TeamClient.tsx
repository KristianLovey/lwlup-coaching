'use client'
import { useState, useEffect, useRef, type CSSProperties } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, Instagram, Loader2, Pencil, Plus, X } from 'lucide-react'
import Footer from '@/app/components/Footer'
import Navbar from '@/app/components/Navbar'
import PageHero from '@/app/components/site/PageHero'
import PageCta from '@/app/components/site/PageCta'
import { Num } from '@/components/ui/num'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasAuthCookie } from '@/lib/auth-cookie'
import { toAthleteStat, sortAthletes, lifterSlug, glpTier, type AthleteStat } from '@/lib/team-member'
import { refreshPublicPages } from './actions'
import { useLanguage } from '@/context/LanguageContext'
import '@/app/site.css'

type AthleteForm = {
  name: string
  nickname: string
  img: string
  category: string
  squat: string
  bench: string
  deadlift: string
  total: string
  glp: string
  instagram: string
  highlights: string
  is_active: boolean
}

const emptyForm: AthleteForm = {
  name: '', nickname: '', img: '', category: '', squat: '', bench: '',
  deadlift: '', total: '', glp: '', instagram: '', highlights: '', is_active: true,
}

function normName(s: string | null | undefined) {
  if (!s) return ''
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()
}

export default function TeamClient({ initial }: { initial: AthleteStat[] }) {
  const { t } = useLanguage()
  const [filter, setFilter] = useState('ALL')
  // Popis stiže sa servera (page.tsx); preglednik ga ponovno učitava samo nakon uređivanja
  const [athletes, setAthletes] = useState<AthleteStat[]>(initial)
  const [isAdmin, setIsAdmin] = useState(false)

  // Supabase u pregledniku samo za prijavljene (uređivanje); posjetitelj ga ne preuzima
  const sbRef = useRef<SupabaseClient | null>(null)
  const getSb = async () => {
    if (!sbRef.current) sbRef.current = (await import('@/lib/supabase/client')).createClient()
    return sbRef.current
  }

  // Admin modal state
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<AthleteForm>(emptyForm)
  const [modalSaving, setModalSaving] = useState(false)
  const [modalError, setModalError] = useState('')

  // Nakon izmjene: svjež popis odmah ovdje, a keširane javne stranice osvježi server
  const loadAthletes = async () => {
    const supabase = await getSb()
    const { data } = await supabase.from('lwlup_members').select('*').eq('is_active', true)
    setAthletes(sortAthletes((data ?? []).map(toAthleteStat)))
    refreshPublicPages().catch(err => console.error('team: refreshPublicPages', err))
  }

  useEffect(() => {
    if (!hasAuthCookie()) return
    const init = async () => {
      const supabase = await getSb()
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user?.id) {
        const { data: prof } = await supabase.from('lifters').select('role').eq('id', session.user.id).single()
        setIsAdmin(prof?.role === 'admin')
      }
    }
    init()
  }, [])

  const filteredMembers = athletes.filter(m => {
    if (filter === 'ALL')   return true
    if (filter === 'MEN')   return m.category === 'M' || m.category.startsWith('M-')
    if (filter === 'WOMEN') return m.category === 'F' || m.category.startsWith('F-')
    return true
  })

  const totalAthletes = athletes.length
  const maxTotal = athletes.length > 0 ? Math.max(...athletes.map(a => a.total)) : 0
  const combinedTotal = athletes.reduce((s, a) => s + a.total, 0)
  const topGlp = athletes.length > 0 ? Math.max(...athletes.map(a => a.glp)) : 0

  const TEAM_STATS = [
    { label: t('team.stats.athletes'),  value: totalAthletes,  unit: '' },
    { label: t('team.stats.bestTotal'), value: maxTotal,       unit: 'kg' },
    { label: t('team.stats.combined'),  value: combinedTotal,  unit: 'kg' },
    { label: t('team.stats.glp'),       value: topGlp,         unit: '' },
  ]
  const FILTERS: [string, string, number][] = [
    ['ALL',   t('team.filter.all'),   athletes.length],
    ['MEN',   t('team.filter.men'),   athletes.filter(m => m.category === 'M' || m.category.startsWith('M-')).length],
    ['WOMEN', t('team.filter.women'), athletes.filter(m => m.category === 'F' || m.category.startsWith('F-')).length],
  ]

  const openAdd = () => {
    setEditingId(null)
    setForm(emptyForm)
    setModalError('')
    setShowModal(true)
  }

  const openEdit = (member: AthleteStat) => {
    setEditingId(member.id)
    setForm({
      name:       member.name,
      nickname:   member.nickname ?? '',
      img:        member.img ?? '',
      category:   member.category,
      squat:      member.squat > 0 ? String(member.squat) : '',
      bench:      member.bench > 0 ? String(member.bench) : '',
      deadlift:   member.deadlift > 0 ? String(member.deadlift) : '',
      total:      member.total > 0 ? String(member.total) : '',
      glp:        member.glp > 0 ? String(member.glp) : '',
      instagram:  member.instagram ?? '',
      highlights: (member.highlights ?? []).join('\n'),
      is_active:  true,
    })
    setModalError('')
    setShowModal(true)
  }

  const saveAthlete = async () => {
    if (!form.name.trim()) { setModalError('Ime je obavezno.'); return }
    setModalSaving(true)
    setModalError('')
    const sq = parseFloat(form.squat) || 0
    const bp = parseFloat(form.bench) || 0
    const dl = parseFloat(form.deadlift) || 0
    const tot = parseFloat(form.total) || (sq + bp + dl) || 0
    const glp = parseFloat(form.glp) || 0
    const highlights = form.highlights.split('\n').map(s => s.trim()).filter(Boolean)
    const payload = {
      name:          form.name.trim(),
      nickname:      form.nickname.trim() || null,
      img:           form.img.trim() || null,
      category:      form.category.trim(),
      squat:         sq,
      bench:         bp,
      deadlift:      dl,
      total:         tot,
      glp:           glp,
      instagram:     form.instagram.trim() || null,
      highlights:    highlights.length > 0 ? highlights : null,
      is_active:     form.is_active,
      updated_at:    new Date().toISOString(),
    }
    const supabase = await getSb()
    let err: any
    if (editingId) {
      const res = await supabase.from('lwlup_members').update(payload).eq('id', editingId)
      err = res.error
    } else {
      const res = await supabase.from('lwlup_members').insert({ ...payload, display_order: athletes.length })
      err = res.error
    }
    if (err) { setModalError(err.message); setModalSaving(false); return }
    await loadAthletes()
    setShowModal(false)
    setModalSaving(false)
  }

  const deleteAthlete = async () => {
    if (!editingId) return
    if (!confirm('Sakriti ovog sportistu s javne stranice? (is_active = false)')) return
    const supabase = await getSb()
    await supabase.from('lwlup_members').update({ is_active: false }).eq('id', editingId)
    await loadAthletes()
    setShowModal(false)
  }

  const setF = (k: keyof AthleteForm, v: string | boolean) => setForm(f => ({ ...f, [k]: v }))

  const fields = (list: [string, keyof AthleteForm, string, string?][]) => list.map(([label, key, ph, type]) => (
    <div key={key} className="s-field">
      <label htmlFor={`tm-${key}`}>{label}</label>
      <input id={`tm-${key}`} className="s-input" value={form[key] as string} onChange={e => setF(key, e.target.value)} placeholder={ph}
        type={type ?? 'text'} min={type === 'number' ? '0' : undefined} step={key === 'glp' ? '0.01' : undefined} />
    </div>
  ))

  return (
    <div className="s-page">
      <Navbar variant="solid" />
      <main>

      <PageHero eyebrow={t('team.eyebrow')} title="LWL UP" dim="TEAM" desc={t('team.desc')}
        aside={
          <div className="s-kpis tm-kpis">
            {TEAM_STATS.map((st, i) => (
              <div key={i} className={'s-kpi' + (i === 1 ? ' s-kpi--accent' : '')}>
                <b><Num value={st.value} />{st.unit && <small className="tm-unit">{st.unit}</small>}</b>
                <span>{st.label}</span>
              </div>
            ))}
          </div>
        }>
        <div className="s-chips" role="group" aria-label="Filter">
          {FILTERS.map(([f, label, n]) => (
            <button key={f} type="button" className="s-chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {label} <span className="s-chip-n">{n}</span>
            </button>
          ))}
        </div>
      </PageHero>

      {/* MREŽA LIFTERA */}
      <section className="s-section s-section--tight">
        <div className="s-wrap">
            <div className="tm-grid">
              {filteredMembers.map((member, i) => {
                const hl = member.highlights?.filter(Boolean) ?? []
                const tier = member.glp > 0 ? glpTier(member.glp) : null
                return (
                  <article key={member.id} className="tm-card s-card" style={{ '--d': `${Math.min(i, 8) * 60}ms` } as CSSProperties}>
                    {isAdmin && (
                      <button type="button" className="tm-edit" onClick={e => { e.stopPropagation(); openEdit(member) }}>
                        <Pencil size={11} /> UREDI
                      </button>
                    )}

                    <div className="tm-photo">
                      {member.img ? (
                        <Image src={member.img} alt={member.name} fill
                          sizes="(max-width: 560px) 50vw, (max-width: 768px) calc(100vw - 40px), (max-width: 1200px) 50vw, 340px"
                          unoptimized={!member.img.startsWith('/slike/')} decoding="async"
                          // prvi red je na mobitelu odmah na ekranu
                          {...(i < 2 ? { priority: true } : { loading: 'lazy' as const })}
                          style={{ objectFit: 'cover' }}
                          onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none' }} />
                      ) : (
                        <div className="tm-photo-empty" aria-hidden>
                          <svg width="72" height="72" viewBox="0 0 80 80" fill="none"><circle cx="40" cy="28" r="16" fill="#fff" /><path d="M8 72c0-17.673 14.327-32 32-32s32 14.327 32 32" fill="#fff" /></svg>
                        </div>
                      )}
                      <span className="tm-shade" />
                      {member.nickname && <span className="tm-nick">„{member.nickname}“</span>}
                      {member.category && <span className="tm-cat">{member.category}</span>}
                    </div>

                    <div className="tm-body">
                      <div className="tm-head">
                        {/* poveznica je rastegnuta preko cijele kartice (.tm-link::after) */}
                        <h2 className="tm-name"><Link href={`/team/${lifterSlug(member.name)}`} className="tm-link">{member.name}</Link></h2>
                        {member.instagram && (
                          <a href={member.instagram} target="_blank" rel="noopener noreferrer" className="tm-ig" aria-label={`${member.name} na Instagramu`}>
                            <Instagram size={17} />
                          </a>
                        )}
                      </div>

                      {member.total > 0 ? (
                        <>
                          <div className="tm-lifts">
                            {([['SQUAT', member.squat], ['BENCH', member.bench], ['DEADLIFT', member.deadlift]] as const).map(([label, val]) => (
                              <div key={label} className="tm-lift">
                                <span>{label}</span>
                                <b>{val}</b>
                              </div>
                            ))}
                          </div>
                          <div className="tm-total">
                            <div>
                              <span className="tm-k">TOTAL</span>
                              <b className="tm-total-n">{member.total}<small>kg</small></b>
                            </div>
                            <div className="tm-glp">
                              <span className="tm-k">GLP</span>
                              <b>{member.glp}</b>
                              {tier && <em style={{ color: tier.color }}>{tier.label}</em>}
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="tm-nodata">{t('team.noData')}</div>
                      )}

                      {hl.length > 0 && (
                        <ul className="tm-hl">
                          {hl.map((h, idx) => <li key={idx}>{h}</li>)}
                        </ul>
                      )}

                      <span className="tm-more" aria-hidden>{t('lf.open')} <ArrowRight size={13} strokeWidth={2.4} /></span>
                    </div>
                  </article>
                )
              })}

              {isAdmin && (
                <button type="button" className="tm-add" onClick={openAdd}>
                  <Plus size={30} />
                  <span>DODAJ LIFTERA</span>
                </button>
              )}
              {!isAdmin && filteredMembers.length === 0 && <div className="s-empty tm-empty">{t('team.noData')}</div>}
            </div>
          <p className="tm-source">
            {t('team.source')}{' '}
            <a href="https://www.openpowerlifting.org" target="_blank" rel="noopener noreferrer">openpowerlifting.org</a>
          </p>
        </div>
      </section>

      <PageCta title={`${t('team.cta.title1')} ${t('team.cta.title2')}`} sub={t('team.cta.desc')}
        primary={{ href: '/survey', label: t('team.cta.btn') }} secondary={{ href: '/records', label: t('nav.records') }} />

      </main>
      <Footer />

      {/* Admin: dodaj / uredi liftera */}
      <Dialog.Root open={showModal} onOpenChange={setShowModal}>
        <Dialog.Portal>
          <Dialog.Overlay className="tm-overlay" />
          <Dialog.Content className="tm-modal" aria-describedby={undefined}>
            <Dialog.Close className="tm-x" aria-label="Zatvori"><X size={18} /></Dialog.Close>
            <Dialog.Title className="tm-modal-t">{editingId ? 'UREDI LIFTERA' : 'DODAJ LIFTERA'}</Dialog.Title>

            <div className="tm-form">
              <div className="tm-row2">{fields([['IME I PREZIME *', 'name', 'Ime Prezime'], ['NADIMAK', 'nickname', '"The Beast"']])}</div>
              {fields([['KATEGORIJA', 'category', 'npr. M-93, F-72']])}
              <div className="tm-row4">{fields([['ČUČANJ kg', 'squat', '0', 'number'], ['BENCH kg', 'bench', '0', 'number'], ['MRTVO kg', 'deadlift', '0', 'number'], ['TOTAL kg', 'total', '0', 'number']])}</div>
              {fields([['GL POINTS', 'glp', '0.00', 'number']])}
              <div className="tm-row2">{fields([['INSTAGRAM URL', 'instagram', 'https://instagram.com/...'], ['SLIKA URL', 'img', 'https://...']])}</div>
              <div className="s-field">
                <label htmlFor="tm-highlights">HIGHLIGHTS <span className="tm-hint">(jedan po liniji)</span></label>
                <textarea id="tm-highlights" className="s-input" value={form.highlights} onChange={e => setF('highlights', e.target.value)} placeholder={"3x prvak države\nIPF Junior rekord"} rows={3} />
              </div>

              {modalError && <div className="tm-err" role="alert">{modalError}</div>}

              <div className="tm-actions">
                {editingId && <button type="button" className="tm-btn tm-btn--danger" onClick={deleteAthlete}>SAKRIJ</button>}
                <Dialog.Close className="tm-btn tm-btn--ghost">ODUSTANI</Dialog.Close>
                <button type="button" className="tm-btn tm-btn--primary" onClick={saveAthlete} disabled={modalSaving}>
                  {modalSaving ? <><Loader2 size={12} className="tm-spin" /> SPREMA...</> : 'SPREMI'}
                </button>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <style>{`
        .tm-source { margin: clamp(28px, 4vh, 44px) 0 0; font-size: 0.78rem; color: var(--s-mute); }
        .tm-source a { color: var(--s-dim); text-decoration: underline; text-underline-offset: 3px; }
        .tm-source a:hover { color: #fff; }
        /* kombinirani total ima 7 znamenki: manji broj, a "kg" ostaje u istom redu */
        .tm-kpis .s-kpi b { font-size: clamp(1.5rem, 2.6vw, 2.6rem); white-space: nowrap; }
        @media (max-width: 900px) { .tm-kpis .s-kpi b { font-size: 2.2rem; } }
        @media (max-width: 560px) { .tm-kpis .s-kpi b { font-size: 1.7rem; } }
        .tm-unit { font-size: 0.42em; color: var(--s-mute); margin-left: 4px; font-family: var(--fm); font-weight: 700; letter-spacing: 0.06em; }

        .tm-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr)); gap: clamp(12px, 1.6vw, 20px); }
        .tm-card { position: relative; display: flex; flex-direction: column; overflow: hidden; transition: border-color 0.3s, transform 0.5s var(--s-ease); animation: tmIn 0.7s var(--s-ease) both; animation-delay: var(--d, 0ms); }
        .tm-card:hover { border-color: var(--s-line-3); transform: translateY(-3px); }
        @keyframes tmIn { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: none; } }

        .tm-photo { position: relative; aspect-ratio: 4 / 4.4; overflow: hidden; background: #0d0d0d; border-bottom: 1px solid var(--s-line); }
        .tm-photo img { filter: grayscale(1) contrast(1.05) brightness(0.85); transition: filter 0.6s ease, transform 1s var(--s-ease); }
        .tm-card:hover .tm-photo img { filter: grayscale(0.15) brightness(0.95); transform: scale(1.05); }
        .tm-photo-empty { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; opacity: 0.1; background: #121212; }
        .tm-shade { position: absolute; inset: 0; background: linear-gradient(to top, rgba(10,10,10,0.85) 0%, transparent 45%); pointer-events: none; }
        .tm-nick { position: absolute; top: 12px; right: 12px; padding: 6px 10px; background: #0a0a0a; border: 1px solid var(--s-line-2); font-size: 0.62rem; font-weight: 800; letter-spacing: 0.16em; }
        .tm-cat { position: absolute; left: 12px; bottom: 12px; padding: 5px 9px; background: #0a0a0a; border: 1px solid var(--s-line-2); font-family: var(--fd); font-weight: 600; font-size: 0.78rem; letter-spacing: 0.1em; }
        .tm-edit { position: absolute; top: 12px; left: 12px; z-index: 3; display: inline-flex; align-items: center; gap: 6px; padding: 6px 9px; background: #0a0a0a; border: 1px solid var(--s-line-2); color: var(--s-dim); font: inherit; font-size: 0.58rem; font-weight: 800; letter-spacing: 0.16em; cursor: pointer; }
        .tm-edit:hover { color: #fff; border-color: #fff; }

        .tm-body { padding: clamp(18px, 2vw, 24px); display: flex; flex-direction: column; flex: 1; }
        .tm-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 16px; }
        .tm-name { font-family: var(--fd); font-weight: 700; text-transform: uppercase; font-size: clamp(1.45rem, 1.9vw, 1.75rem); line-height: 1.02; margin: 0; }
        .tm-link { color: inherit; text-decoration: none; }
        .tm-link::after { content: ''; position: absolute; inset: 0; z-index: 1; }
        .tm-link:focus-visible::after { outline: 2px solid #fff; outline-offset: -3px; }
        .tm-more { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: auto; padding-top: 14px; border-top: 1px solid var(--s-line); font-size: 0.6rem; font-weight: 800; letter-spacing: 0.22em; color: var(--s-mute); transition: color 0.25s; }
        .tm-hl + .tm-more { border-top: none; }
        .tm-more svg { transition: transform 0.35s var(--s-ease); }
        .tm-card:hover .tm-more { color: #fff; }
        .tm-card:hover .tm-more svg { color: var(--s-accent); transform: translateX(4px); }
        .tm-ig { position: relative; z-index: 2; color: var(--s-mute); flex-shrink: 0; margin-top: 2px; transition: color 0.2s; }
        .tm-ig:hover { color: var(--s-accent); }
        .tm-lifts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid var(--s-line); }
        .tm-lift { padding: 13px 0 13px 12px; border-left: 1px solid var(--s-line); display: flex; flex-direction: column; gap: 6px; }
        .tm-lift:first-child { border-left: none; padding-left: 0; }
        .tm-lift span, .tm-k { font-size: 0.54rem; font-weight: 800; letter-spacing: 0.22em; color: var(--s-mute); }
        .tm-lift b { font-family: var(--fd); font-weight: 700; font-size: 1.5rem; line-height: 1; font-variant-numeric: tabular-nums; }
        .tm-total { display: flex; justify-content: space-between; align-items: flex-end; padding: 14px 0; border-top: 1px solid var(--s-line); }
        .tm-total > div { display: flex; flex-direction: column; gap: 6px; }
        .tm-total-n { font-family: var(--fd); font-weight: 700; font-size: 2.3rem; line-height: 1; font-variant-numeric: tabular-nums; }
        .tm-total-n small { font-size: 0.4em; color: var(--s-mute); margin-left: 5px; font-family: var(--fm); letter-spacing: 0.06em; }
        .tm-glp { align-items: flex-end; text-align: right; }
        .tm-glp b { font-family: var(--fd); font-weight: 600; font-size: 1.3rem; line-height: 1; color: var(--s-dim); }
        .tm-glp em { font-style: normal; font-size: 0.5rem; font-weight: 800; letter-spacing: 0.18em; }
        .tm-nodata { padding: 30px 0; text-align: center; border-top: 1px solid var(--s-line); font-size: 0.66rem; letter-spacing: 0.2em; color: var(--s-mute); font-weight: 700; }
        .tm-hl { list-style: none; margin: 0; padding: 14px 0 0; border-top: 1px solid var(--s-line); display: flex; flex-direction: column; gap: 8px; }
        .tm-hl li { position: relative; padding-left: 18px; font-size: 0.8rem; line-height: 1.5; color: var(--s-dim); }
        .tm-hl li::before { content: ''; position: absolute; left: 0; top: 0.7em; width: 9px; height: 2px; background: var(--s-accent); }
        .tm-add { min-height: 320px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; background: transparent; border: 1px dashed var(--s-line-2); color: var(--s-mute); cursor: pointer; font: inherit; font-size: 0.64rem; font-weight: 800; letter-spacing: 0.28em; transition: border-color 0.2s, color 0.2s; }
        .tm-add:hover { border-color: #fff; color: #fff; }
        .tm-empty { grid-column: 1 / -1; }

        /* admin modal (Radix Dialog) */
        .tm-overlay { position: fixed; inset: 0; z-index: 1000; background: rgba(0,0,0,0.78); backdrop-filter: blur(4px); animation: tmFade 0.2s ease; }
        .tm-modal { position: fixed; z-index: 1001; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(580px, calc(100vw - 32px)); max-height: calc(100vh - 40px); overflow-y: auto; background: var(--s-card); border: 1px solid var(--s-line-2); box-shadow: 0 40px 100px rgba(0,0,0,0.7); padding: clamp(24px, 4vw, 36px); font-family: var(--fm); color: #fff; animation: tmPop 0.3s var(--s-ease); }
        .tm-modal:focus-visible { outline: none !important; }
        .tm-modal-t { margin: 0 0 24px; font-size: 0.64rem; font-weight: 800; letter-spacing: 0.32em; color: var(--s-mute) !important; font-family: var(--fm); }
        .tm-x { position: absolute; top: 14px; right: 14px; width: 36px; height: 36px; display: inline-flex; align-items: center; justify-content: center; background: transparent; border: 1px solid var(--s-line-2); color: var(--s-dim); cursor: pointer; }
        .tm-x:hover { color: #fff; border-color: #fff; }
        .tm-form { display: flex; flex-direction: column; gap: 16px; }
        .tm-row2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
        .tm-row4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
        .tm-hint { color: var(--s-faint); letter-spacing: 0.1em; text-transform: none; }
        .tm-err { font-size: 0.78rem; color: #ff6b6b; }
        .tm-actions { display: flex; gap: 10px; margin-top: 6px; }
        .tm-btn { min-height: 48px; padding: 0 18px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; font: inherit; font-size: 0.64rem; font-weight: 800; letter-spacing: 0.2em; cursor: pointer; border: 1px solid var(--s-line-2); background: transparent; color: var(--s-dim); transition: background 0.2s, color 0.2s, border-color 0.2s; }
        .tm-btn--ghost { flex: 1; }
        .tm-btn--ghost:hover { color: #fff; border-color: #fff; }
        .tm-btn--primary { flex: 2; background: #fff; color: #000; border-color: #fff; }
        .tm-btn--primary:hover { background: var(--s-accent); border-color: var(--s-accent); color: #fff; }
        .tm-btn--primary:disabled { opacity: 0.5; cursor: not-allowed; }
        .tm-btn--danger { color: #ff6b6b; border-color: rgba(255,107,107,0.35); }
        .tm-btn--danger:hover { background: rgba(255,107,107,0.12); }
        .tm-spin { animation: tmSpin 1s linear infinite; }
        @keyframes tmSpin { to { transform: rotate(360deg); } }
        @keyframes tmFade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes tmPop { from { opacity: 0; transform: translate(-50%, calc(-50% + 16px)); } to { opacity: 1; transform: translate(-50%, -50%); } }

        @media (max-width: 560px) {
          .tm-row4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .tm-row2 { grid-template-columns: minmax(0, 1fr); }
          .s-chips .s-chip { flex: 1 1 0; justify-content: center; padding: 0 8px; }

          /* mobitel: dvije kartice u redu umjesto jedne preko cijelog ekrana */
          .tm-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
          .tm-photo { aspect-ratio: 4 / 4.6; }
          .tm-photo-empty svg { width: 44px; height: 44px; }
          .tm-nick { top: 6px; right: 6px; max-width: calc(100% - 12px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 4px 6px; font-size: 0.5rem; letter-spacing: 0.1em; }
          .tm-cat { left: 6px; bottom: 6px; padding: 3px 6px; font-size: 0.66rem; }
          .tm-edit { top: 6px; left: 6px; padding: 4px 6px; font-size: 0.5rem; }
          .tm-body { padding: 10px 10px 12px; }
          .tm-head { gap: 6px; margin-bottom: 8px; }
          .tm-name { font-size: 1rem; line-height: 1.05; }
          .tm-ig svg { width: 14px; height: 14px; }
          .tm-lift { padding: 8px 0 8px 6px; gap: 4px; }
          .tm-lift span, .tm-k { font-size: 0.42rem; letter-spacing: 0.12em; }
          .tm-lift b { font-size: 0.98rem; }
          .tm-total { padding: 8px 0 6px; }
          .tm-total > div { gap: 4px; }
          .tm-total-n { font-size: 1.45rem; }
          .tm-total-n small { margin-left: 3px; }
          .tm-glp b { font-size: 0.9rem; }
          .tm-glp em { font-size: 0.4rem; letter-spacing: 0.1em; }
          .tm-nodata { padding: 16px 0; font-size: 0.52rem; letter-spacing: 0.12em; }
          .tm-hl { padding-top: 8px; gap: 5px; }
          .tm-hl li { padding-left: 11px; font-size: 0.66rem; line-height: 1.4; }
          .tm-hl li::before { width: 6px; top: 0.65em; }
          .tm-more { padding-top: 9px; font-size: 0.5rem; letter-spacing: 0.16em; }
          .tm-add { min-height: 220px; }
        }
        @media (prefers-reduced-motion: reduce) { .tm-card, .tm-overlay, .tm-modal { animation: none; } }
      `}</style>
    </div>
  )
}
