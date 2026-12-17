'use client'
import { useState, useEffect, type CSSProperties } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { MapPin, Users, ChevronDown, ExternalLink, Trophy } from 'lucide-react'
import Footer from '@/app/components/Footer'
import Navbar from '@/app/components/Navbar'
import PageHero from '@/app/components/site/PageHero'
import PageCta from '@/app/components/site/PageCta'
import { useReveal } from '@/app/components/site/use-reveal'
import { Collapse } from '@/components/ui/collapse'
import { Num } from '@/components/ui/num'
import { MEET_GALLERIES } from '@/lib/galleries'
import type { CompAthlete, Competition } from '@/lib/public-data'
import { useLanguage } from '@/context/LanguageContext'
import '@/app/site.css'

// Galerija (Radix Dialog + povlačenje prstom) se učita tek kad je netko otvori
const MeetGallery = dynamic(() => import('@/app/components/site/MeetGallery').then(x => x.MeetGallery), { ssr: false })

type Athlete = CompAthlete

const DAY = 86_400_000
const daysUntil = (d: string, now: number) => Math.ceil((new Date(d + 'T00:00:00').getTime() - now) / DAY)
/** Trenutno vrijeme tek nakon montiranja: server (UTC, keširan) i preglednik inače
 *  izračunaju različit broj dana do natjecanja i hidracija se ne poklopi. */
function useNow() {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => { setNow(Date.now()) }, [])
  return now
}
const kg = (v: number | null) => (v == null ? '—' : String(v).replace('.', ','))
/** Poredak u tablici: plasman, pa total; bez rezultata na kraj. */
const byResult = (a: Athlete, b: Athlete) =>
  (a.result_place ?? 999) - (b.result_place ?? 999) || (b.result_total ?? 0) - (a.result_total ?? 0) || a.name.localeCompare(b.name)
const podiums = (c: Competition) => (c.athletes ?? []).filter(a => a.result_place != null && a.result_place <= 3).length

function DateBlock({ date, locale }: { date: string; locale: string }) {
  const d = new Date(date + 'T00:00:00')
  return (
    <div className="cm-date" aria-hidden>
      <b>{d.getDate()}</b>
      <span>{d.toLocaleDateString(locale, { month: 'short' }).replace('.', '')}</span>
      <small>{d.getFullYear()}</small>
    </div>
  )
}

function StatusBadge({ status, label }: { status: Competition['status']; label: string }) {
  return <span className={'cm-status cm-status--' + status}><i />{label}</span>
}

function CompetitionCard({ comp, index }: { comp: Competition; index: number }) {
  const { t, lang } = useLanguage()
  const rv = useReveal<HTMLElement>()
  const [open, setOpen] = useState(false)
  const [galOpen, setGalOpen] = useState(false)
  // fotografije natjecanja (lib/galleries.ts); bez njih nema gumba ni bloka galerije
  const photos = MEET_GALLERIES[comp.id] ?? []
  const locale = lang === 'en' ? 'en-GB' : 'hr-HR'
  const athletes = [...(comp.athletes ?? [])].sort(byResult)
  const has = athletes.length > 0
  const done = comp.status === 'completed'
  const now = useNow()
  const left = now == null ? null : daysUntil(comp.date, now)
  const pods = podiums(comp)
  const name = comp.name.trim()
  const fullDate = new Date(comp.date + 'T00:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })
  const label = { announced: t('comp.status.announced'), ongoing: t('comp.status.ongoing'), completed: t('comp.status.completed') }[comp.status]

  return (
    <article ref={rv.ref} className={'cm-card ' + rv.cls + (open || galOpen ? ' is-open' : '')} style={{ '--d': `${(index % 6) * 60}ms` } as CSSProperties}>
      <div className="cm-row">
        <DateBlock date={comp.date} locale={locale} />

        <div className="cm-main">
          <StatusBadge status={comp.status} label={label} />
          <h3 className="cm-name">{name}</h3>
          <div className="cm-meta">
            <span className="cm-meta-date">{fullDate}</span>
            {comp.location && <span><MapPin size={13} />{comp.location}</span>}
            {has && <span><Users size={13} />{athletes.length} {t('comp.liftersCount')}</span>}
            {done && pods > 0 && <span className="cm-meta-pod"><Trophy size={13} />{pods} {t('comp.podiums').toLowerCase()}</span>}
          </div>
          {comp.description && <p className="s-body cm-desc">{comp.description}</p>}
        </div>

        <div className="cm-side">
          {!done && left != null && left > 0 && (
            <div className="cm-count"><b>{left}</b><span>{t('comp.days')}</span></div>
          )}
          {!done && left != null && left <= 0 && <div className="cm-soon">{t('comp.today')}</div>}
          <div className="cm-actions">
            {comp.results_url && (
              <a href={comp.results_url} target="_blank" rel="noopener noreferrer" className="s-chip cm-link">
                {t('comp.results')} <ExternalLink size={12} />
              </a>
            )}
            {photos.length > 0 && (
              <button type="button" className="s-chip cm-toggle" aria-expanded={galOpen} onClick={() => setGalOpen(o => !o)}>
                {galOpen ? t('comp.hide') : t('comp.gallery')} <span className="s-chip-n">{photos.length}</span>
                <ChevronDown size={13} className="cm-chev" />
              </button>
            )}
            {has && (
              <button type="button" className="s-chip cm-toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>
                {open ? t('comp.hide') : t('comp.lifters')} <span className="s-chip-n">{athletes.length}</span>
                <ChevronDown size={13} className="cm-chev" />
              </button>
            )}
          </div>
        </div>
      </div>

      <Collapse open={open && has}>
        <div className="cm-results">
          <div className="s-label cm-results-l">{done ? t('comp.athleteResults') : t('comp.athletesAt')}</div>
          <div className="cm-table" role="table">
            {done && (
              <div className="cm-tr cm-th" role="row">
                <span role="columnheader">#</span>
                <span role="columnheader">{t('comp.lifterCol')}</span>
                <span role="columnheader">S</span><span role="columnheader">B</span><span role="columnheader">D</span>
                <span role="columnheader">TOTAL</span>
              </div>
            )}
            {athletes.map(a => (
              <div key={a.id} className={'cm-tr' + (done ? '' : ' cm-tr--plain')} role="row">
                {done && (
                  <span className={'cm-place' + (a.result_place && a.result_place <= 3 ? ` cm-place--${a.result_place}` : '')} role="cell">
                    {a.result_place ?? '—'}
                  </span>
                )}
                <span className="cm-who" role="cell">
                  <span className="cm-av">
                    {a.img
                      ? <Image src={a.img} alt="" fill sizes="40px" quality={50} style={{ objectFit: 'cover' }} />
                      : <span className="cm-ini">{a.name.split(' ').map(w => w[0]).slice(0, 2).join('')}</span>}
                  </span>
                  <span className="cm-who-t">
                    <b>{a.name}</b>
                    <small>{a.result_notes || a.category}</small>
                    {done && a.result_total != null && <small className="cm-sbd">S {kg(a.result_squat)} · B {kg(a.result_bench)} · D {kg(a.result_deadlift)}</small>}
                  </span>
                </span>
                {done && <>
                  <span className="cm-n" role="cell" data-l="S">{kg(a.result_squat)}</span>
                  <span className="cm-n" role="cell" data-l="B">{kg(a.result_bench)}</span>
                  <span className="cm-n" role="cell" data-l="D">{kg(a.result_deadlift)}</span>
                  <span className="cm-n cm-total" role="cell">{a.result_total ? <>{kg(a.result_total)}<small>kg</small></> : '—'}</span>
                </>}
              </div>
            ))}
          </div>
        </div>
      </Collapse>

      <Collapse open={galOpen && photos.length > 0}>
        <div className="cm-results">
          <div className="s-label cm-results-l">{t('comp.gallery')}</div>
          <MeetGallery photos={photos} title={name}
            labels={{ open: t('comp.galleryOpen'), prev: t('comp.galleryPrev'), next: t('comp.galleryNext'), close: t('comp.galleryClose'), of: t('comp.galleryOf') }} />
        </div>
      </Collapse>
    </article>
  )
}

function NextUp({ comp }: { comp: Competition }) {
  const { t, lang } = useLanguage()
  const locale = lang === 'en' ? 'en-GB' : 'hr-HR'
  const now = useNow()
  const left = now == null ? null : daysUntil(comp.date, now)
  const n = comp.athletes?.length ?? 0
  return (
    <div className="cm-next s-card">
      <div className="cm-next-copy">
        <div className="s-label cm-next-l"><i />{t('comp.next')}</div>
        <h2 className="cm-next-name">{comp.name.trim()}</h2>
        <div className="cm-meta">
          <span className="cm-meta-date">{new Date(comp.date + 'T00:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          {comp.location && <span><MapPin size={13} />{comp.location}</span>}
          {n > 0 && <span><Users size={13} />{n} {t('comp.liftersCount')}</span>}
        </div>
      </div>
      <div className="cm-next-count">
        {left == null ? null : left > 0 ? <><b><Num value={left} /></b><span>{t('comp.days')}</span></> : <span className="cm-soon">{t('comp.today')}</span>}
      </div>
    </div>
  )
}

export default function CompetitionsClient({ initial, today }: { initial: Competition[]; today: string }) {
  const { t } = useLanguage()
  const now = useNow()
  // Podaci stižu sa servera (page.tsx); nema učitavanja u pregledniku
  const competitions = initial
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'announced' | 'completed'>('all')
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc'>('date-desc')

  const availableYears = Array.from(new Set(competitions.map(c => new Date(c.date).getFullYear()))).sort((a, b) => b - a)

  const filtered = competitions
    .filter(c => {
      const year = new Date(c.date).getFullYear()
      const matchYear = selectedYear === 'all' || year === selectedYear
      const matchStatus = statusFilter === 'all' || c.status === statusFilter ||
        (statusFilter === 'announced' && (c.status === 'announced' || c.status === 'ongoing'))
      return matchYear && matchStatus
    })
    .sort((a, b) => (sortBy === 'date-asc' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)))

  // prije montiranja vrijedi datum sa servera: inače kartica prošlog natjecanja bljesne pa nestane i sve poskoči
  const upcomingAll = competitions.filter(c => c.status !== 'completed' && (now == null ? c.date >= today : daysUntil(c.date, now) >= 0)).sort((a, b) => a.date.localeCompare(b.date))
  const next = upcomingAll[0]
  const kpis = {
    upcoming: competitions.filter(c => c.status !== 'completed').length,
    completed: competitions.filter(c => c.status === 'completed').length,
    appearances: competitions.reduce((s, c) => s + (c.athletes?.length ?? 0), 0),
    podiums: competitions.reduce((s, c) => s + podiums(c), 0),
  }

  const years = sortBy === 'date-asc' ? [...availableYears].reverse() : availableYears
  const groups = years
    .map(y => ({ y, list: filtered.filter(c => new Date(c.date).getFullYear() === y) }))
    .filter(g => g.list.length)

  return (
    <div className="s-page cm">
      <Navbar variant="solid" />
      <main>

      <PageHero eyebrow={t('comp.eyebrow')} title={t('comp.title1')} dim={t('comp.title2')} desc={t('comp.desc')}
        aside={
          <div className="s-kpis cm-kpis">
            <div className="s-kpi"><b><Num value={kpis.upcoming} /></b><span>{t('comp.filter.upcoming')}</span></div>
            <div className="s-kpi"><b><Num value={kpis.completed} /></b><span>{t('comp.filter.completed')}</span></div>
            <div className="s-kpi"><b><Num value={kpis.appearances} /></b><span>{t('comp.appearances')}</span></div>
            <div className="s-kpi s-kpi--accent"><b><Num value={kpis.podiums} /></b><span>{t('comp.podiums')}</span></div>
          </div>
        } />

      {/* ── Filteri ── */}
      <div className="cm-bar">
        <div className="s-wrap cm-bar-in">
          <div className="s-chips cm-scroll" role="group" aria-label="Godina">
            <button type="button" className="s-chip" aria-pressed={selectedYear === 'all'} onClick={() => setSelectedYear('all')}>{t('comp.allYears')}</button>
            {availableYears.map(y => (
              <button key={y} type="button" className="s-chip" aria-pressed={selectedYear === y} onClick={() => setSelectedYear(y)}>{y}</button>
            ))}
          </div>
          <div className="cm-bar-r">
            <div className="s-chips cm-scroll" role="group" aria-label="Status">
              {([['all', t('comp.filter.all')], ['announced', t('comp.filter.upcoming')], ['completed', t('comp.filter.completed')]] as const).map(([f, label]) => (
                <button key={f} type="button" className="s-chip" aria-pressed={statusFilter === f} onClick={() => setStatusFilter(f)}>{label}</button>
              ))}
            </div>
            <div className="cm-seg" role="group" aria-label="Redoslijed">
              <button type="button" aria-pressed={sortBy === 'date-desc'} onClick={() => setSortBy('date-desc')}>{t('comp.sortNew')}</button>
              <button type="button" aria-pressed={sortBy === 'date-asc'} onClick={() => setSortBy('date-asc')}>{t('comp.sortOld')}</button>
            </div>
            <button type="button" className="s-chip cm-sort-m" onClick={() => setSortBy(sortBy === 'date-desc' ? 'date-asc' : 'date-desc')}
              aria-label={`Redoslijed: ${sortBy === 'date-desc' ? t('comp.sortNew') : t('comp.sortOld')}`}>
              {sortBy === 'date-desc' ? t('comp.sortNew') : t('comp.sortOld')} <span aria-hidden>{sortBy === 'date-desc' ? '↓' : '↑'}</span>
            </button>
          </div>
        </div>
      </div>

      <section className="s-section cm-list">
        <div className="s-wrap">
            <>
              {next && statusFilter !== 'completed' && (selectedYear === 'all' || selectedYear === new Date(next.date).getFullYear()) && <NextUp comp={next} />}

              {groups.length === 0 ? (
                <div className="s-empty">{t('comp.noResults')}</div>
              ) : groups.map(g => (
                <div key={g.y} className="cm-year">
                  <div className="cm-year-h">
                    <h2 className="cm-year-n">{g.y}</h2>
                    <i />
                    <span className="s-label">{g.list.length} {t('comp.count')}</span>
                  </div>
                  <div className="cm-cards">
                    {g.list.map((c, i) => <CompetitionCard key={c.id} comp={c} index={i} />)}
                  </div>
                </div>
              ))}

              <p className="cm-source">
                {t('team.source')}{' '}
                <a href="https://www.openpowerlifting.org" target="_blank" rel="noopener noreferrer">openpowerlifting.org</a>
              </p>
            </>
        </div>
      </section>

      <PageCta title={`${t('team.cta.title1')} ${t('team.cta.title2')}`} sub={t('team.cta.desc')}
        primary={{ href: '/survey', label: t('team.cta.btn') }} secondary={{ href: '/team', label: t('nav.team') }} />

      </main>
      <Footer />

      <style>{`
        .cm *, .cm *::before, .cm *::after { box-sizing: border-box; }
        .cm-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }

        /* traka filtera: lijepi se ispod navigacije */
        .cm-bar { position: sticky; top: var(--s-nav); z-index: 20; background: rgba(10,10,10,0.88); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border-bottom: 1px solid var(--s-line); padding: 12px var(--s-pad-x); }
        .cm-bar-in { display: flex; justify-content: space-between; align-items: center; gap: 12px 24px; flex-wrap: wrap; }
        .cm-bar-r { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
        .cm-seg { display: inline-flex; border: 1px solid var(--s-line-2); }
        .s-page .cm-seg button { height: 36px; padding: 0 14px; background: none; border: none; color: var(--s-mute); font: inherit; font-size: 0.6rem; font-weight: 800; letter-spacing: 0.18em; cursor: pointer; transition: color 0.2s, background 0.2s; }
        .s-page .cm-seg button + button { border-left: 1px solid var(--s-line-2); }
        .s-page .cm-seg button:hover { color: #fff; }
        .s-page .cm-seg button[aria-pressed="true"] { background: rgba(255,255,255,0.1); color: #fff; }
        .s-page .cm-sort-m { display: none; }

        .cm-list { padding-top: clamp(32px, 6vh, 64px); }

        /* sljedeće natjecanje */
        .cm-next { position: relative; overflow: hidden; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 24px; padding: clamp(22px, 3vw, 40px); margin-bottom: clamp(32px, 6vh, 56px);
          background: radial-gradient(ellipse 60% 120% at 100% 50%, rgba(155,92,255,0.16), transparent 70%), var(--s-card); border-top: 2px solid var(--s-accent); }
        .cm-next-l { display: flex; align-items: center; gap: 12px; color: var(--s-accent); }
        .cm-next-l i { width: 8px; height: 8px; border-radius: 50%; background: var(--s-accent); box-shadow: 0 0 0 4px rgba(155,92,255,0.2); animation: cmPulse 2s ease-in-out infinite; }
        @keyframes cmPulse { 50% { box-shadow: 0 0 0 8px rgba(155,92,255,0); } }
        .cm-next-name { font-family: var(--fd); font-weight: 700; text-transform: uppercase; font-size: clamp(1.8rem, 3.6vw, 3rem); line-height: 1.05; margin: 14px 0 14px; }
        .cm-next-count { text-align: right; }
        .cm-next-count b { display: block; font-family: var(--fd); font-weight: 700; font-size: clamp(3.6rem, 8vw, 6.4rem); line-height: 0.95; color: #fff; font-variant-numeric: tabular-nums; }
        .cm-next-count span { font-size: 0.6rem; font-weight: 800; letter-spacing: 0.3em; color: var(--s-mute); }

        /* godina */
        .cm-year + .cm-year { margin-top: clamp(40px, 7vh, 72px); }
        .cm-year-h { display: flex; align-items: center; gap: 18px; margin-bottom: 16px; }
        .cm .cm-year-n { margin: 0; font-family: var(--fd); font-weight: 700; font-size: clamp(2.4rem, 5vw, 3.6rem); line-height: 1; color: transparent; -webkit-text-stroke: 1.5px rgba(255,255,255,0.35); }
        .cm-year-h i { flex: 1; height: 1px; background: var(--s-line); }
        .cm-cards { display: flex; flex-direction: column; gap: 10px; }

        /* kartica natjecanja */
        .cm-card { background: var(--s-card); border: 1px solid var(--s-line-2); box-shadow: var(--s-card-shadow); transition: border-color 0.25s, opacity 0.8s var(--s-ease), transform 0.8s var(--s-ease); transition-delay: 0s, var(--d, 0ms), var(--d, 0ms); }
        .cm-card:hover, .cm-card.is-open { border-color: var(--s-line-3); }
        .cm-row { display: grid; grid-template-columns: 92px minmax(0, 1fr) auto; gap: clamp(16px, 2.4vw, 32px); align-items: center; padding: clamp(16px, 2vw, 24px); }
        .cm-date { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; height: 92px; border: 1px solid var(--s-line-2); background: #111; }
        .cm-date b { font-family: var(--fd); font-weight: 700; font-size: 2.3rem; line-height: 1; color: #fff; }
        .cm-date span { font-size: 0.62rem; font-weight: 800; letter-spacing: 0.22em; text-transform: uppercase; color: var(--s-dim); }
        .cm-date small { font-size: 0.56rem; letter-spacing: 0.16em; color: var(--s-mute); }
        .cm-main { min-width: 0; }
        .cm-status { display: inline-flex; align-items: center; gap: 8px; font-size: 0.56rem; font-weight: 800; letter-spacing: 0.24em; color: var(--s-mute); }
        .cm-status i { width: 6px; height: 6px; border-radius: 50%; background: var(--s-faint); }
        .cm-status--announced { color: #fff; }
        .cm-status--announced i { background: var(--s-accent); }
        .cm-status--ongoing { color: #fff; }
        .cm-status--ongoing i { background: var(--s-accent); box-shadow: 0 0 0 3px rgba(155,92,255,0.3); }
        .cm-name { font-family: var(--fd); font-weight: 700; text-transform: uppercase; font-size: clamp(1.3rem, 2.2vw, 1.85rem); line-height: 1.12; margin: 8px 0 10px; overflow-wrap: anywhere; }
        .cm-meta { display: flex; flex-wrap: wrap; gap: 6px 18px; font-size: 0.84rem; color: var(--s-dim); }
        .cm-meta span { display: inline-flex; align-items: center; gap: 6px; }
        .cm-meta svg { color: var(--s-faint); flex-shrink: 0; }
        .cm-meta-date { display: none !important; }
        .cm-next .cm-meta-date { display: inline-flex !important; }
        .cm-meta-pod { color: #fff; }
        .cm-meta-pod svg { color: var(--s-accent); }
        .cm-desc { margin-top: 10px; max-width: 70ch; }
        .cm-side { display: flex; flex-direction: column; align-items: flex-end; gap: 12px; }
        .cm-count { text-align: right; }
        .cm-count b { display: block; font-family: var(--fd); font-weight: 700; font-size: 2.6rem; line-height: 1; color: #fff; }
        .cm-count span { font-size: 0.54rem; font-weight: 800; letter-spacing: 0.26em; color: var(--s-mute); }
        .cm-soon { font-size: 0.6rem; font-weight: 800; letter-spacing: 0.22em; color: var(--s-accent); }
        .cm-actions { display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
        .cm-link { text-decoration: none; }
        .cm-chev { transition: transform 0.3s var(--s-ease); }
        .cm-toggle[aria-expanded="true"] .cm-chev { transform: rotate(180deg); }

        /* rezultati */
        .cm-results { border-top: 1px solid var(--s-line); padding: clamp(14px, 2vw, 22px) clamp(16px, 2vw, 24px) clamp(16px, 2vw, 24px); }
        .cm-results-l { margin-bottom: 12px; }
        .cm-table { display: flex; flex-direction: column; }
        .cm-tr { display: grid; grid-template-columns: 44px minmax(0, 1fr) repeat(3, 72px) 96px; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--s-line); }
        .cm-tr:last-child { border-bottom: none; }
        .cm-tr--plain { grid-template-columns: minmax(0, 1fr); }
        .cm-th { padding: 0 0 8px; font-size: 0.54rem; font-weight: 800; letter-spacing: 0.22em; color: var(--s-faint); }
        .cm-th span:nth-child(n+3) { text-align: right; }
        .cm-place { width: 34px; height: 34px; display: inline-flex; align-items: center; justify-content: center; font-family: var(--fd); font-weight: 700; font-size: 1rem; color: var(--s-dim); border: 1px solid var(--s-line-2); }
        .cm-place--1 { background: var(--s-accent); border-color: var(--s-accent); color: #fff; }
        .cm-place--2, .cm-place--3 { border-color: #fff; color: #fff; }
        .cm-who { display: flex; align-items: center; gap: 12px; min-width: 0; }
        .cm-av { position: relative; width: 40px; height: 40px; flex-shrink: 0; overflow: hidden; background: #111; border: 1px solid var(--s-line-2); }
        .cm-av img { filter: grayscale(0.4); }
        .cm-ini { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-family: var(--fd); font-weight: 700; font-size: 0.9rem; color: var(--s-dim); }
        .cm-who-t { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
        .cm-who-t b { font-size: 0.92rem; font-weight: 700; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cm-who-t small { font-size: 0.74rem; color: var(--s-mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cm-sbd { display: none; }
        .cm-n { text-align: right; font-family: var(--fd); font-weight: 600; font-size: 1.05rem; color: var(--s-dim); font-variant-numeric: tabular-nums; }
        .cm-total { color: #fff; font-size: 1.25rem; font-weight: 700; }
        .cm-total small { font-size: 0.55em; margin-left: 3px; color: var(--s-mute); font-family: var(--fm); }

        .cm-source { margin: clamp(32px, 5vh, 48px) 0 0; font-size: 0.78rem; color: var(--s-mute); }
        .cm-source a { color: var(--s-dim); text-decoration: underline; text-underline-offset: 3px; }
        .cm-source a:hover { color: #fff; }

        @media (max-width: 1100px) {
          .cm-bar-in { flex-direction: column; align-items: stretch; }
          .cm-bar-r { justify-content: space-between; }
        }
        @media (max-width: 760px) {
          .cm-bar { padding: 10px 0; }
          .cm-bar-in { gap: 8px; }
          .cm-scroll { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding: 0 20px; }
          .cm-scroll::-webkit-scrollbar { display: none; }
          .cm-bar-r { flex-wrap: nowrap; gap: 8px; padding-right: 20px; width: 100%; min-width: 0; }
          .cm-bar-r .cm-scroll { flex: 1; min-width: 0; padding-right: 0; }
          .cm-seg { display: none; }
          .s-page .cm-sort-m { display: inline-flex; flex-shrink: 0; gap: 6px; }
          .cm-row { grid-template-columns: 64px minmax(0, 1fr); align-items: start; }
          .cm-date { height: 72px; }
          .cm-date b { font-size: 1.8rem; }
          .cm-side { grid-column: 1 / -1; flex-direction: row; align-items: center; justify-content: space-between; padding-top: 12px; border-top: 1px solid var(--s-line); }
          .cm-count { display: flex; align-items: baseline; gap: 8px; }
          .cm-count b { font-size: 1.8rem; }
          .cm-actions { justify-content: flex-end; }
          .cm-next { grid-template-columns: minmax(0, 1fr); }
          .cm-next-count { text-align: left; display: flex; align-items: baseline; gap: 12px; }
          .cm-tr { grid-template-columns: 34px minmax(0, 1fr) auto; }
          .cm-tr--plain { grid-template-columns: minmax(0, 1fr); }
          .cm-th { display: none; }
          .cm-place { width: 30px; height: 30px; font-size: 0.9rem; }
          .cm-n[data-l] { display: none; }
          .s-page .cm-sbd { display: block; color: var(--s-dim); font-variant-numeric: tabular-nums; }
        }
        /* mobitel: niže kartice, manji datum i naslov */
        @media (max-width: 560px) {
          .cm-list { padding-top: 24px; }
          .cm-year + .cm-year { margin-top: 32px; }
          .cm-year-h { margin-bottom: 10px; gap: 12px; }
          .cm .cm-year-n { font-size: 2rem; -webkit-text-stroke-width: 1.2px; }
          .cm-cards { gap: 8px; }
          .cm-row { grid-template-columns: 50px minmax(0, 1fr); gap: 12px; padding: 14px; }
          .cm-date { height: 58px; }
          .cm-date b { font-size: 1.45rem; }
          .cm-date span { font-size: 0.52rem; letter-spacing: 0.16em; }
          .cm-date small { font-size: 0.48rem; }
          .cm-name { font-size: 1.12rem; line-height: 1.1; margin: 6px 0 6px; }
          .cm-meta { gap: 4px 12px; font-size: 0.74rem; }
          .cm-desc { margin-top: 6px; font-size: 0.8rem; line-height: 1.5; }
          .cm-side { padding-top: 10px; gap: 8px; }
          .cm-count b { font-size: 1.5rem; }
          .cm-actions .s-chip { height: 32px; }
          .cm-next { padding: 18px; gap: 12px; margin-bottom: 28px; }
          .cm-next-name { font-size: 1.5rem; margin: 10px 0; }
          .cm-next-count b { font-size: 2.8rem; }
          .cm-results { padding: 12px 14px 14px; }
        }
        @media (max-width: 420px) {
          .cm-side { flex-wrap: wrap; }
          .cm-actions { width: 100%; justify-content: stretch; }
          .cm-actions > * { flex: 1; justify-content: center; }
        }
        @media (prefers-reduced-motion: reduce) { .cm-next-l i { animation: none; } }
      `}</style>
    </div>
  )
}
