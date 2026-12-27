'use client'
import { useState, type CSSProperties } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, ExternalLink, Instagram } from 'lucide-react'
import Navbar from '@/app/components/Navbar'
import Footer from '@/app/components/Footer'
import LogoMark from '@/app/components/home/LogoMark'
import StarSky from '@/app/components/site/StarSky'
import PageCta from '@/app/components/site/PageCta'
import { Eyebrow } from '@/app/components/site/Eyebrow'
import { useReveal } from '@/app/components/site/use-reveal'
import { Collapse } from '@/components/ui/collapse'
import { Num } from '@/components/ui/num'
import { glpTier, lifterSlug } from '@/lib/team-member'
import type { LifterEntry, LifterProfile, LiftKey, MetricKey, NationalRecord, RecordLift } from '@/lib/lifter'
import { useLanguage } from '@/context/LanguageContext'
import ProgressChart, { type Point } from './ProgressChart'
import '@/app/site.css'

/*
 * Profil liftera u jeziku naslovnice: hero (obrubljeno ime + fotografija u
 * ljubičastom svjetlu) → osobni rekordi → državni rekordi → progres → sva natjecanja.
 * Podaci dolaze sa servera (lib/lifter.ts: OpenPowerlifting, baza kluba, registar rekorda HPLS-a).
 */

const LIFTS: { key: LiftKey; label: string }[] = [
  { key: 'squat', label: 'SQUAT' }, { key: 'bench', label: 'BENCH PRESS' }, { key: 'deadlift', label: 'DEADLIFT' },
]
const METRICS: { key: MetricKey; label: string }[] = [
  { key: 'total', label: 'Total' }, { key: 'squat', label: 'Squat' }, { key: 'bench', label: 'Bench' },
  { key: 'deadlift', label: 'Deadlift' }, { key: 'glp', label: 'GLP' },
]
/** OPL piše države i divizije engleski. */
const HR: Record<string, string> = {
  Hungary: 'Mađarska', Czechia: 'Češka', Luxembourg: 'Luksemburg', Lithuania: 'Litva', Spain: 'Španjolska',
  Slovenia: 'Slovenija', Austria: 'Austrija', Germany: 'Njemačka', Italy: 'Italija', Poland: 'Poljska', France: 'Francuska',
  Serbia: 'Srbija', Romania: 'Rumunjska', Slovakia: 'Slovačka', Sweden: 'Švedska', Norway: 'Norveška', Denmark: 'Danska',
  Juniors: 'Juniori', 'Sub-Juniors': 'Kadeti',
}

const REC_LIFT: Record<RecordLift, string> = { squat: 'SQUAT', bench: 'BENCH PRESS', deadlift: 'DEADLIFT', total: 'TOTAL' }
const AGE: Record<string, [string, string]> = {
  'mladi-juniori': ['Mlađi juniori', 'Sub-juniors'], juniori: ['Juniori', 'Juniors'], seniori: ['Seniori', 'Open'],
  'veterani-1': ['Veterani 1', 'Masters 1'], 'veterani-2': ['Veterani 2', 'Masters 2'], 'veterani-3': ['Veterani 3', 'Masters 3'], 'veterani-4': ['Veterani 4', 'Masters 4'],
}
/** koliko je rekord stajao: "2 god. 3 mj.", "5 mj.", "12 dana" */
function stood(from: string, to: string, en: boolean): string {
  const a = new Date(from + 'T00:00:00'), b = new Date(to + 'T00:00:00')
  let m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()
  if (b.getDate() < a.getDate()) m--
  if (m < 1) {
    const d = Math.round((b.getTime() - a.getTime()) / 86_400_000)
    return en ? `${d} day${d === 1 ? '' : 's'}` : `${d} ${d === 1 ? 'dan' : 'dana'}`
  }
  const y = Math.floor(m / 12), mo = m % 12
  return [y && (en ? `${y} yr${y === 1 ? '' : 's'}` : `${y} god.`), mo && (en ? `${mo} mo` : `${mo} mj.`)].filter(Boolean).join(' ')
}
/** "83" → "−83 kg", "+84" ostaje */
const wClass = (w: string) => (w.startsWith('+') ? w : `\u2212${w}`) + '\u00a0kg'
/** koliko redova rekorda je vidljivo prije gumba */
const REC_SHOWN = 8

const kg = (v: number | null | undefined) => (v == null || v === 0 ? '—' : String(Math.round(v * 100) / 100).replace('.', ','))
const yearOf = (date: string) => date.slice(0, 4)

function Attempts({ label, e, k, best }: { label: string; e: LifterEntry; k: LiftKey; best: string }) {
  const list = e.attempts[k]
  if (!list.length && !e[k]) return null
  return (
    <div className="lf-att">
      <span className="lf-att-l">{label}</span>
      {list.length > 0
        ? list.map((a, i) => (a.ok
          ? <span key={i} className={'lf-try' + (a.kg === e[k] ? ' lf-try--best' : '')}>{kg(a.kg)}</span>
          : <s key={i} className="lf-try lf-try--miss">{kg(a.kg)}</s>))
        : <span className="lf-try lf-try--best">{kg(e[k])} <small>{best}</small></span>}
    </div>
  )
}

function MeetRow({ e, locale }: { e: LifterEntry; locale: string }) {
  const { t, lang } = useLanguage()
  const [open, setOpen] = useState(false)
  const tr = (s: string) => (lang === 'en' ? s : HR[s] ?? s)
  const d = new Date(e.date + 'T00:00:00')
  const more = e.url != null || Object.values(e.attempts).some(a => a.length > 0)
  const meta = [
    [e.town, tr(e.country)].filter(Boolean).join(', '),
    e.federation, tr(e.division), e.weightClass && `${e.weightClass}\u00a0kg`,
  ].filter(Boolean).join(' · ')

  const row = (
    <>
      <span className="lf-date"><b>{d.getDate()}</b><span>{d.toLocaleDateString(locale, { month: 'short' }).replace('.', '')}</span></span>
      <span className="lf-what">
        <span className="lf-meet">{e.meet}</span>
        <span className="lf-meta">{e.event === 'B' && <em>{t('lf.m.bench')}</em>}{meta}</span>
      </span>
      <span className="lf-nums">
        {([['S', 'squat'], ['B', 'bench'], ['D', 'deadlift']] as const).map(([l, k]) => (
          <span key={k} className={'lf-n' + (e[k] == null ? ' is-none' : '')}>
            <small>{l}{e.prs.includes(k) && <i className="lf-pr" title={t('lf.prog.pr')}>PR</i>}{e.nr.some(x => x.lift === k) && <i className="lf-dr" title={t('lf.nr.one')}>DR</i>}</small>{kg(e[k])}
          </span>
        ))}
        <span className="lf-n lf-n--total">
          <small>TOTAL{e.event !== 'B' && e.prs.includes('total') && <i className="lf-pr" title={t('lf.prog.pr')}>PR</i>}{e.nr.some(x => x.lift === 'total') && <i className="lf-dr" title={t('lf.nr.one')}>DR</i>}</small>{e.event === 'B' ? '—' : kg(e.total)}
        </span>
      </span>
      <span className={'lf-place' + (e.place && e.place <= 3 ? ` lf-place--${e.place}` : '')}>{e.dq ? 'DSQ' : e.place ? `${e.place}.` : '—'}</span>
      <ChevronDown size={16} className="lf-chev" style={more ? undefined : { visibility: 'hidden' }} />
    </>
  )

  return (
    <li className={'lf-row' + (open ? ' is-open' : '')}>
      {more
        ? <button type="button" className="lf-line" aria-expanded={open} onClick={() => setOpen(o => !o)}>{row}</button>
        : <div className="lf-line">{row}</div>}
      <Collapse open={open}>
        <div className="lf-detail">
          <div className="lf-atts">
            <Attempts label="SQUAT" e={e} k="squat" best={t('lf.m.best')} />
            <Attempts label="BENCH" e={e} k="bench" best={t('lf.m.best')} />
            <Attempts label="DEADLIFT" e={e} k="deadlift" best={t('lf.m.best')} />
          </div>
          <div className="lf-detail-r">
            {e.glp != null && e.event === 'SBD' && <span className="lf-glp"><small>GLP</small>{kg(e.glp)}</span>}
            {e.url && <a href={e.url} target="_blank" rel="noopener noreferrer" className="s-chip lf-off">{t('lf.m.results')} <ExternalLink size={12} /></a>}
          </div>
        </div>
      </Collapse>
    </li>
  )
}

function RecordRow({ r, locale, name }: { r: NationalRecord; locale: string; name: string }) {
  const { t, lang } = useLanguage()
  const d = new Date(r.date + 'T00:00:00')
  const en = lang === 'en'
  const age = AGE[r.age]?.[en ? 1 : 0] ?? r.age.replace(/-/g, ' ')
  const bpOnly = r.lift === 'bench' && r.event === 'bp'
  const own = r.prev && r.prev.name.trim().toLowerCase() === name.trim().toLowerCase()
  return (
    <li className={'lf-rec' + (r.standing ? ' is-standing' : '')}>
      <span className="lf-date"><b>{d.getFullYear()}</b><span>{d.toLocaleDateString(locale, { day: 'numeric', month: 'short' }).replace(/\.$/, '')}</span></span>
      <span className="lf-what">
        <span className="lf-rec-l">{REC_LIFT[r.lift]}{bpOnly && <em>{t('lf.m.bench')}</em>}{r.equipped && <em>{t('lf.nr.equipped')}</em>}</span>
        <span className="lf-rec-c">{age} · {wClass(r.weightClass)}</span>
        {r.meet && <span className="lf-meta">{r.meet}</span>}
        {r.prev !== undefined && (
          <span className="lf-rec-p">
            {r.prev
              ? <><b>{t('lf.nr.broke')}</b> {kg(r.prev.kg)}&nbsp;kg · {own ? t('lf.nr.own') : r.prev.name} · <span className="lf-nw">{t('lf.nr.stood')} {stood(r.prev.date, r.date, en)}</span></>
              : t('lf.nr.first')}
          </span>
        )}
      </span>
      <span className="lf-rec-kg s-num">{kg(r.kg)}<small>kg</small></span>
      <span className="lf-rec-s">{r.standing ? t('lf.nr.standing') : t('lf.nr.former')}</span>
    </li>
  )
}

export default function LifterClient({ profile }: { profile: LifterProfile }) {
  const { t, lang } = useLanguage()
  const { member, entries, records, best, oplUrl, prev, next } = profile
  const locale = lang === 'en' ? 'en-GB' : 'hr-HR'
  const [all, setAll] = useState(false)
  const [allRec, setAllRec] = useState(false)
  const bestHead = useReveal()
  const bestRv = useReveal()
  const progHead = useReveal()
  const progRv = useReveal()
  const meetsHead = useReveal()
  const recHead = useReveal()
  const recRv = useReveal()

  const parts = member.name.trim().split(/\s+/)
  const last = parts.length > 1 ? parts[parts.length - 1] : ''
  const first = (last ? parts.slice(0, -1) : parts).join(' ')
  // nadimak koji je samo dio imena ("Tara") ne govori ništa novo
  const nick = member.nickname && !member.name.toLowerCase().includes(member.nickname.trim().toLowerCase()) ? member.nickname : null
  const longest = Math.max(...parts.map(p => p.length), 6)

  const day = (s: string) => new Date(s + 'T00:00:00').toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
  const hasBest = best.total.kg > 0 || LIFTS.some(l => best[l.key].kg > 0)
  const tier = member.glp > 0 ? glpTier(member.glp) : null
  const highlights = member.highlights?.filter(Boolean) ?? []
  const stats = [
    { n: entries.length, label: t('lf.k.meets') },
    { n: entries.filter(e => e.place === 1).length, label: t('lf.k.wins') },
    { n: entries.filter(e => e.place != null && e.place <= 3).length, label: t('lf.k.podiums') },
    { n: new Set(entries.map(e => yearOf(e.date))).size, label: t('lf.k.seasons') },
  ]

  // Serija za graf: od najstarijeg; dva nastupa istog dana (SBD + bench) daju jednu točku, s većim rezultatom
  const series = (k: MetricKey): Point[] => {
    const out: Point[] = []
    for (const e of [...entries].reverse()) {
      const v = e[k]
      if (v == null || e.dq || (e.event !== 'SBD' && k !== 'bench')) continue
      const p = { id: e.id, date: e.date, value: v, meet: e.meet, pr: false }
      const had = out[out.length - 1]
      if (had?.date === e.date) { if (v > had.value) out[out.length - 1] = p } else out.push(p)
    }
    let max = 0
    for (const p of out) { p.pr = p.value > max; max = Math.max(max, p.value) }
    return out
  }
  // za liniju trebaju barem dvije točke; discipline s jednom se ne nude, a bez ijedne nema ni sekcije
  const metrics = METRICS.filter(x => series(x.key).length > 1)
  const [picked, setMetric] = useState<MetricKey>('total')
  const metric = metrics.some(x => x.key === picked) ? picked : metrics[0]?.key ?? 'total'
  const points = series(metric)
  const unit = metric === 'glp' ? 'GLP' : 'kg'
  const start = points[0]?.value ?? 0
  const peak = points.reduce((a, p) => Math.max(a, p.value), 0)

  const standing = records.filter(r => r.standing).length
  const recMeets = new Set(records.map(r => r.date + r.meet)).size
  const recStats = [
    { n: standing, label: t('lf.nr.k.standing') },
    { n: records.length, label: t('lf.nr.k.all') },
    { n: recMeets, label: t('lf.nr.k.meets') },
  ]
  // redni brojevi sekcija ovise o tome koje postoje
  const order = [records.length > 0 && 'nr', entries.length > 0 && metrics.length > 0 && 'prog', entries.length > 0 && 'meets'].filter(Boolean)
  const idx = (k: string) => String(order.indexOf(k) + 2).padStart(2, '0')

  const years = Array.from(new Set(entries.map(e => yearOf(e.date)))).map(y => ({ y, list: entries.filter(e => yearOf(e.date) === y) }))

  // Dugačke karijere: prvo najnovije godine (barem 6 nastupa), ostalo na gumb
  let cut = 0, shown = 0
  while (cut < years.length && shown < 6) shown += years[cut++].list.length
  if (entries.length - shown < 3) cut = years.length
  const yearBlock = (g: (typeof years)[number]) => (
    <div key={g.y} className="lf-year">
      <div className="lf-year-h">
        <span className="lf-year-n">{g.y}</span><i />
        <span className="s-label">{g.list.length} {g.list.length === 1 ? t('lf.m.count1') : t('lf.m.count')}</span>
      </div>
      <ul className="lf-rows">{g.list.map(e => <MeetRow key={e.id} e={e} locale={locale} />)}</ul>
    </div>
  )

  return (
    <div className="s-page lf">
      <noscript><style>{'.s-rv{opacity:1!important;transform:none!important}'}</style></noscript>
      <Navbar variant="transparent" />
      <main>

      {/* ══ HERO ══════════════════════════════════════════════════ */}
      <section className="lf-hero">
        <div className="lf-bg" aria-hidden />
        <StarSky className="lf-sky" startDelay={1200} density={0.8} />
        <div className="s-wrap lf-hero-in">
          <div className="lf-copy">
            <Link href="/team" className="lf-back lf-up"><ArrowLeft size={14} strokeWidth={2.4} /> {t('lf.back')}</Link>
            <Eyebrow className="lf-up">{t('lf.role')}</Eyebrow>
            <h1 className="s-h1 lf-title" style={{ '--len': longest } as CSSProperties}>
              <span className="lf-t"><span className="s-outline" style={{ '--i': 0 } as CSSProperties}>{first}</span></span>{' '}
              {last && <span className="lf-t"><span style={{ '--i': 1 } as CSSProperties}>{last}</span></span>}
            </h1>
            {nick && <p className="lf-nick lf-up" style={{ '--d': '300ms' } as CSSProperties}>„{nick}“</p>}
            {(member.instagram || oplUrl) && (
              <div className="lf-btns lf-up" style={{ '--d': '420ms' } as CSSProperties}>
                {member.instagram && <a href={member.instagram} target="_blank" rel="noopener noreferrer" className="s-btn">INSTAGRAM <Instagram size={16} strokeWidth={2.2} /></a>}
                {oplUrl && <a href={oplUrl} target="_blank" rel="noopener noreferrer" className={'s-btn' + (member.instagram ? ' s-btn--ghost' : '')}>{t('lf.opl')} <ArrowUpRight className="s-arrow" size={16} strokeWidth={2.4} /></a>}
              </div>
            )}
          </div>

          <div className="lf-stage lf-up" style={{ '--d': '240ms' } as CSSProperties}>
            <span className="lf-light" aria-hidden />
            {/\d/.test(member.category) && <div className={'lf-tag' + (member.img ? '' : ' lf-tag--mark')}><span>{t('lf.cat')}</span><b>{member.category}</b></div>}
            {member.img ? (
              <div className="lf-photo">
                {/* vodoravna fotografija u uspravnom okviru se povećava do visine okvira, zato šire od samog okvira */}
                <Image src={member.img} alt={member.name} fill priority quality={75}
                  sizes="(max-width: 900px) 110vw, 780px" unoptimized={!member.img.startsWith('/slike/')} style={{ objectFit: 'cover' }} />
              </div>
            ) : <LogoMark className="lf-mark" glow />}
          </div>
        </div>
      </section>

      {!hasBest && entries.length === 0 ? (
        <section className="s-section s-section--rule">
          <div className="s-wrap lf-none">
            <h2 className="s-h2">{t('lf.empty.t')}</h2>
            <p className="s-lead">{t('lf.empty.d')}</p>
          </div>
        </section>
      ) : (
        <>
          {/* ══ 01 NAJBOLJI LIFTOVI ═══════════════════════════════════ */}
          <section id="rekordi" className="s-section s-section--rule">
            <div className="s-wrap">
              <div ref={bestHead.ref} className={'s-head ' + bestHead.cls}>
                <div>
                  <Eyebrow idx="01">{t('lf.best.eyebrow')}</Eyebrow>
                  <h2 className="s-h2">{t('lf.best.t1')}<br /><span className="s-dimword">{t('lf.best.t2')}</span></h2>
                </div>
                <p className="s-lead" style={{ maxWidth: '40ch' }}>{t('lf.best.desc')}</p>
              </div>

              <div ref={bestRv.ref} className={'lf-best ' + bestRv.cls}>
                <div className="lf-total">
                  <span className="lf-total-l">{t('lf.best.total')}</span>
                  <span className="lf-total-n s-num"><Num value={bestRv.inView ? best.total.kg : 0} locales={locale} /><small>kg</small></span>
                  <span className="lf-total-m">{best.total.meet ? <>{best.total.meet}<br />{day(best.total.date!)}</> : best.total.kg > 0 && t('lf.best.noMeet')}</span>
                  {tier && <span className="lf-total-g"><span>GLP</span><b className="s-num">{kg(member.glp)}</b><em>{tier.label}</em></span>}
                </div>
                <div className="lf-lifts s-grid-lines">
                  {LIFTS.map(({ key, label }) => {
                    const b = best[key]
                    const share = best.total.kg > 0 ? Math.round((b.kg / best.total.kg) * 100) : 0
                    return (
                      <div key={key} className="lf-lift">
                        <div className="lf-lift-h">
                          <span className="s-label">{label}</span>
                          {b.tried > 0 && <span className="lf-made">{b.made}/{b.tried} {t('lf.best.made')}</span>}
                        </div>
                        <div className="lf-lift-n s-num"><Num value={bestRv.inView ? b.kg : 0} locales={locale} /><small>kg</small></div>
                        <div className="lf-lift-m">{b.meet ? <>{b.meet} <span>{day(b.date!)}</span></> : b.kg > 0 && t('lf.best.noMeet')}</div>
                        {share > 0 && (
                          <div className="lf-share">
                            <i><b style={{ transform: `scaleX(${bestRv.inView ? Math.min(share, 100) / 100 : 0})` }} /></i>
                            <span>{share} % {t('lf.best.ofTotal')}</span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {highlights.length > 0 && (
                <div className="lf-hl">
                  <span className="s-label">{t('lf.hl')}</span>
                  <ul>{highlights.map((x, i) => <li key={i}>{x}</li>)}</ul>
                </div>
              )}

              {entries.length > 0 && (
                <div className="lf-stats">
                  {stats.map(s => (
                    <div key={s.label} className="lf-stat">
                      <div className="lf-stat-n s-num"><Num value={bestRv.inView ? s.n : 0} /></div>
                      <div className="lf-stat-l">{s.label}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* ══ DRŽAVNI REKORDI (HPLS) ═══════════════════════════════ */}
          {records.length > 0 && (
            <section id="drzavni-rekordi" className="s-section s-section--alt s-section--rule">
              <div className="s-wrap">
                <div ref={recHead.ref} className={'s-head ' + recHead.cls}>
                  <div>
                    <Eyebrow idx={idx('nr')}>{t('lf.nr.eyebrow')}</Eyebrow>
                    <h2 className="s-h2">{t('lf.nr.t1')}<br /><span className="s-dimword">{t('lf.nr.t2')}</span></h2>
                  </div>
                  <p className="s-lead" style={{ maxWidth: '40ch' }}>{t('lf.nr.desc')}</p>
                </div>
                <div ref={recRv.ref} className={recRv.cls}>
                  <div className="lf-stats lf-stats--rec">
                    {recStats.map(s => (
                      <div key={s.label} className="lf-stat">
                        <div className="lf-stat-n s-num"><Num value={recRv.inView ? s.n : 0} /></div>
                        <div className="lf-stat-l">{s.label}</div>
                      </div>
                    ))}
                  </div>
                  <ul className="lf-rows lf-recs">{records.slice(0, REC_SHOWN).map((r, i) => <RecordRow key={i} r={r} locale={locale} name={member.name} />)}</ul>
                  {records.length > REC_SHOWN && (
                    <>
                      <Collapse open={allRec}>
                        <ul className="lf-rows lf-recs lf-recs--more">{records.slice(REC_SHOWN).map((r, i) => <RecordRow key={i} r={r} locale={locale} name={member.name} />)}</ul>
                      </Collapse>
                      {!allRec && (
                        <button type="button" className="s-btn s-btn--ghost lf-all" onClick={() => setAllRec(true)}>
                          {t('lf.nr.all')} ({records.length}) <ChevronDown size={16} strokeWidth={2.4} />
                        </button>
                      )}
                    </>
                  )}
                  <p className="lf-source">
                    {t('lf.nr.source')}{' '}
                    <a href={`https://www.hpls-powerlifting.hr/natjecatelji/${lifterSlug(member.name)}`} target="_blank" rel="noopener noreferrer">hpls-powerlifting.hr</a>
                  </p>
                </div>
              </div>
            </section>
          )}

          {entries.length > 0 && (
            <>
              {/* ══ 02 PROGRES ══════════════════════════════════════════ */}
              {metrics.length > 0 && <section id="progres" className={'s-section s-section--rule' + (records.length ? '' : ' s-section--alt')}>
                <div className="s-wrap">
                  <div ref={progHead.ref} className={'s-head ' + progHead.cls}>
                    <div>
                      <Eyebrow idx={idx('prog')}>{t('lf.prog.eyebrow')}</Eyebrow>
                      <h2 className="s-h2">{t('lf.prog.t1')}<br /><span className="s-dimword">{t('lf.prog.t2')}</span></h2>
                    </div>
                    <p className="s-lead" style={{ maxWidth: '40ch' }}>{t('lf.prog.desc')}</p>
                  </div>

                  <div ref={progRv.ref} className={progRv.cls}>
                    <div className="s-chips lf-metrics" role="group" aria-label={t('lf.prog.metric')}>
                      {metrics.map(x => (
                        <button key={x.key} type="button" className="s-chip" aria-pressed={metric === x.key} onClick={() => setMetric(x.key)}>{x.label}</button>
                      ))}
                    </div>
                    <div className="lf-chart s-card">
                      <div className="lf-sum">
                        <div><span>{t('lf.prog.first')}</span><b className="s-num"><Num value={start} locales={locale} /><small>{unit}</small></b></div>
                        <div><span>{t('lf.prog.top')}</span><b className="s-num"><Num value={peak} locales={locale} /><small>{unit}</small></b></div>
                        <div><span>{t('lf.prog.gain')}</span><b className="s-num">+<Num value={Math.round((peak - start) * 100) / 100} locales={locale} /><small>{unit}</small></b></div>
                        <div className="lf-key">
                          <span><i className="is-pr" />{t('lf.prog.pr')}</span>
                          <span><i />{t('lf.prog.other')}</span>
                        </div>
                      </div>
                      <ProgressChart key={metric} points={points} unit={unit} fmt={v => String(Math.round(v * 100) / 100).replace('.', ',')} />
                    </div>
                  </div>
                </div>
              </section>}

              {/* ══ 03 SVA NATJECANJA ═══════════════════════════════════ */}
              <section id="natjecanja" className={'s-section s-section--rule' + ((records.length > 0) === (metrics.length > 0) ? '' : ' s-section--alt')}>
                <div className="s-wrap">
                  <div ref={meetsHead.ref} className={'s-head ' + meetsHead.cls}>
                    <div>
                      <Eyebrow idx={idx('meets')}>{t('lf.m.eyebrow')}</Eyebrow>
                      <h2 className="s-h2">{t('lf.m.t1')}<br /><span className="s-dimword">{t('lf.m.t2')}</span></h2>
                    </div>
                    <p className="s-lead" style={{ maxWidth: '40ch' }}>{t('lf.m.desc')}</p>
                  </div>
                  {years.slice(0, cut).map(yearBlock)}
                  {cut < years.length && (
                    <>
                      <Collapse open={all}><div className="lf-older">{years.slice(cut).map(yearBlock)}</div></Collapse>
                      {!all && (
                        <button type="button" className="s-btn s-btn--ghost lf-all" onClick={() => setAll(true)}>
                          {t('lf.m.all')} ({entries.length}) <ChevronDown size={16} strokeWidth={2.4} />
                        </button>
                      )}
                    </>
                  )}
                  <p className="lf-source">
                    {t('team.source')}{' '}
                    <a href={oplUrl ?? 'https://www.openpowerlifting.org'} target="_blank" rel="noopener noreferrer">openpowerlifting.org</a>
                  </p>
                </div>
              </section>
            </>
          )}
        </>
      )}

      {prev && next && (
        <div className="lf-pn" role="navigation" aria-label={t('lf.nav')}>
          <Link href={`/team/${prev.slug}`}><span><ArrowLeft size={13} strokeWidth={2.4} /> {t('lf.prev')}</span><b>{prev.name}</b></Link>
          <Link href={`/team/${next.slug}`}><span>{t('lf.next')} <ArrowRight size={13} strokeWidth={2.4} /></span><b>{next.name}</b></Link>
        </div>
      )}

      <PageCta title={`${t('team.cta.title1')} ${t('team.cta.title2')}`} sub={t('team.cta.desc')}
        primary={{ href: '/survey', label: t('team.cta.btn') }} secondary={{ href: '/team', label: t('nav.team') }} />
      </main>
      <Footer />

      <style>{`
        .lf *, .lf *::before, .lf *::after { box-sizing: border-box; }

        /* ══ HERO (kao na naslovnici) ═════════════════════════════ */
        .lf-hero { position: relative; min-height: min(100svh, 900px); display: flex; padding: calc(var(--s-nav) + 24px) var(--s-pad-x) clamp(40px, 7vh, 72px); overflow: hidden; }
        .lf-bg { position: absolute; inset: 0; pointer-events: none;
          background:
            radial-gradient(ellipse 55% 65% at 74% 46%, rgba(155,92,255,0.16), transparent 70%),
            radial-gradient(ellipse 40% 45% at 12% 88%, rgba(255,255,255,0.035), transparent 70%),
            radial-gradient(ellipse 120% 90% at 50% 40%, transparent 55%, rgba(0,0,0,0.6) 100%); }
        .lf-sky { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; display: block;
          -webkit-mask-image: linear-gradient(to bottom, #000 68%, transparent 100%); mask-image: linear-gradient(to bottom, #000 68%, transparent 100%);
          animation: phFade 1.6s ease both; }
        .lf-hero-in { width: 100%; display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.75fr); gap: clamp(24px, 4vw, 64px); align-items: center; }
        .lf-copy { position: relative; z-index: 2; min-width: 0; }
        .lf-back { display: flex; width: fit-content; align-items: center; gap: 10px; margin-bottom: clamp(24px, 5vh, 52px); font-size: 0.64rem; font-weight: 800; letter-spacing: 0.22em; color: var(--s-mute); text-decoration: none; transition: color 0.2s; }
        .lf-back:hover { color: #fff; }
        .lf-back svg { transition: transform 0.35s var(--s-ease); }
        .lf-back:hover svg { transform: translateX(-4px); }
        /* veličina ovisi o najdužoj riječi u imenu, da prezime uvijek stane u jedan red */
        .lf-title { margin: 6px 0 0; font-size: clamp(2.6rem, min(calc(96vw / var(--len)), 17vh), 8.6rem); line-height: 1.04; }
        .lf-title .s-outline { -webkit-text-stroke-width: 2.5px; }
        /* kvačice na velikim slovima (Ž, Č) trebaju mjesta iznad retka */
        .lf-t { display: block; overflow: hidden; padding: 0.16em 0.02em 0.03em; margin: -0.02em -0.02em 0; }
        .lf-t > span { display: inline-block; animation: lfT 1.05s var(--s-ease) both; animation-delay: calc(var(--i) * 95ms + 120ms); }
        @keyframes lfT { from { transform: translateY(118%); } to { transform: none; } }
        .lf-up { animation: phUp 0.95s var(--s-ease) both; animation-delay: var(--d, 0ms); }
        .s-page .lf-nick { margin: clamp(14px, 2vh, 22px) 0 0; font-size: clamp(1rem, 1.5vw, 1.25rem); color: var(--s-dim); }
        .lf-btns { display: flex; flex-wrap: wrap; gap: 12px; margin-top: clamp(24px, 4vh, 40px); }

        .lf-stage { position: relative; width: 100%; max-width: 440px; justify-self: end; display: flex; justify-content: center; }
        .lf-light { position: absolute; left: 50%; top: 50%; width: 170%; aspect-ratio: 1; transform: translate(-50%, -50%); background: radial-gradient(closest-side, rgba(155,92,255,0.3), rgba(155,92,255,0.08) 55%, transparent 75%); pointer-events: none; }
        .lf-photo { position: relative; width: 100%; aspect-ratio: 4 / 5; max-height: 66vh; overflow: hidden; background: #0d0d0d; border: 1px solid var(--s-line-2); box-shadow: 0 40px 80px -30px rgba(0,0,0,0.9); }
        .lf-photo img { filter: grayscale(0.3) contrast(1.04); }
        .lf-mark { position: relative; width: 88%; height: auto; margin: 12% 0; }
        .lf-tag { position: absolute; z-index: 3; left: -18px; bottom: 26px; display: flex; flex-direction: column; gap: 5px; padding: 12px 18px 12px 14px; background: var(--s-bg); border: 1px solid var(--s-line-2); border-left: 2px solid var(--s-accent); }
        .lf-tag--mark { left: 0; bottom: -14px; }
        .lf-tag span { font-size: 0.56rem; font-weight: 800; letter-spacing: 0.28em; color: var(--s-mute); }
        .lf-tag b { font-family: var(--fd); font-weight: 700; font-size: clamp(1.5rem, 2.2vw, 2rem); line-height: 1; color: #fff; }

        .lf-none { display: flex; flex-direction: column; gap: 18px; }

        /* ══ 01 rekordi ═══════════════════════════════════════════ */
        .lf-best { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: 14px; }
        .lf-total { display: flex; flex-direction: column; padding: clamp(22px, 3vw, 40px); background: var(--s-bone); color: var(--s-ink); }
        .lf-total-l { font-size: 0.62rem; font-weight: 800; letter-spacing: 0.28em; color: rgba(0,0,0,0.6); }
        .lf-total-n { margin-top: 14px; font-size: clamp(4.4rem, 10.5vw, 9.6rem); display: flex; align-items: baseline; }
        .lf-total-n small, .lf-lift-n small { margin-left: 8px; font-family: var(--fm); font-size: 1rem; font-weight: 700; letter-spacing: 0; }
        .lf-total-n small { color: rgba(0,0,0,0.55); }
        .lf-total-m { margin-top: 10px; font-size: 0.86rem; line-height: 1.5; color: rgba(0,0,0,0.66); }
        .lf-total-g { display: flex; align-items: baseline; flex-wrap: wrap; gap: 6px 14px; margin-top: auto; padding-top: 18px; }
        .lf-total-g::before { content: ''; flex: 1 0 100%; height: 1px; margin-bottom: 12px; background: rgba(0,0,0,0.14); }
        .lf-total-g span { font-size: 0.62rem; font-weight: 800; letter-spacing: 0.28em; color: rgba(0,0,0,0.6); }
        .lf-total-g b { font-size: 2rem; }
        .lf-total-g em { margin-left: auto; font-style: normal; font-size: 0.66rem; font-weight: 800; letter-spacing: 0.2em; color: var(--s-accent-ink); }
        .lf-lifts { grid-template-rows: repeat(3, 1fr); }
        .lf-lift { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px 24px; padding: clamp(14px, 2.4vh, 26px) clamp(18px, 2.4vw, 32px); }
        .lf-lift-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 16px; }
        .lf-made { font-size: 0.76rem; color: var(--s-mute); font-variant-numeric: tabular-nums; }
        .lf-lift-n { grid-column: 2; grid-row: 1 / 3; display: flex; align-items: baseline; justify-content: flex-end; font-size: clamp(2.6rem, 4.6vw, 4rem); color: #fff; }
        .lf-lift-n small { color: var(--s-mute); }
        .lf-lift-m { font-size: 0.86rem; line-height: 1.45; color: var(--s-dim); }
        .lf-lift-m span { color: var(--s-mute); white-space: nowrap; }
        .lf-share { grid-column: 1 / -1; display: flex; align-items: center; gap: 14px; margin-top: 4px; }
        .lf-share i { flex: 1; height: 3px; background: rgba(255,255,255,0.1); }
        .lf-share b { display: block; height: 100%; background: var(--s-accent); transform-origin: left; transition: transform 1.1s var(--s-ease) 0.2s; }
        .lf-share span { font-size: 0.74rem; color: var(--s-mute); font-variant-numeric: tabular-nums; white-space: nowrap; }

        .lf-hl { display: grid; grid-template-columns: 160px minmax(0, 1fr); gap: 12px 24px; margin-top: 14px; padding: 22px clamp(18px, 2.4vw, 32px); border: 1px solid var(--s-line); }
        .lf-hl ul { margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 8px 28px; }
        .lf-hl li { font-size: 0.9rem; color: #fff; }

        .lf-stats { margin-top: clamp(36px, 6vh, 72px); display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
        .lf-stat { padding: clamp(14px, 2vw, 28px) clamp(18px, 2.4vw, 32px); border-left: 1px solid var(--s-line-2); }
        .lf-stat:first-child { border-left: none; padding-left: 0; }
        .lf-stat-n { font-size: clamp(2.8rem, 5.4vw, 4.8rem); color: #fff; }
        .lf-stat-l { margin-top: 12px; font-size: 0.62rem; font-weight: 800; letter-spacing: 0.24em; color: var(--s-mute); }

        /* ══ 02 progres ═══════════════════════════════════════════ */
        .lf-metrics { margin-bottom: 14px; }
        .lf-chart { padding: clamp(18px, 2.6vw, 36px); }
        .lf-sum { display: flex; flex-wrap: wrap; gap: 16px clamp(28px, 5vw, 72px); margin-bottom: 22px; }
        .lf-sum > div:not(.lf-key) { display: flex; flex-direction: column; gap: 8px; }
        .lf-sum > div:not(.lf-key) span { font-size: 0.58rem; font-weight: 800; letter-spacing: 0.24em; color: var(--s-mute); }
        .lf-sum b { display: flex; align-items: baseline; font-size: clamp(1.7rem, 2.8vw, 2.5rem); color: #fff; }
        .lf-sum small { margin-left: 6px; font-family: var(--fm); font-size: 0.74rem; color: var(--s-mute); }
        .lf-key { display: flex; flex-wrap: wrap; align-self: flex-end; gap: 8px 24px; margin-left: auto; font-size: 0.78rem; color: var(--s-dim); }
        .lf-key span { display: inline-flex; align-items: center; gap: 9px; }
        .lf-key i { width: 10px; height: 10px; border-radius: 50%; border: 2px solid var(--s-accent); }
        .lf-key i.is-pr { background: var(--s-accent); }

        /* ══ 03 natjecanja ════════════════════════════════════════ */
        .lf-year + .lf-year { margin-top: clamp(32px, 5vh, 56px); }
        .lf-older { padding-top: clamp(32px, 5vh, 56px); }
        .s-page .lf-all { margin-top: clamp(20px, 3vh, 32px); }
        .lf-year-h { display: flex; align-items: center; gap: 18px; margin-bottom: 14px; }
        .lf-year-n { font-family: var(--fd); font-weight: 700; font-size: clamp(2.2rem, 4.4vw, 3.2rem); line-height: 1; color: transparent; -webkit-text-stroke: 1.5px rgba(255,255,255,0.35); }
        .lf-year-h i { flex: 1; height: 1px; background: var(--s-line); }
        .lf-rows { list-style: none; margin: 0; padding: 0; border: 1px solid var(--s-line-2); background: var(--s-card); box-shadow: var(--s-card-shadow); }
        .lf-row + .lf-row { border-top: 1px solid var(--s-line); }
        .s-page .lf-line { width: 100%; display: grid; grid-template-columns: 48px minmax(0, 1fr) auto 52px 16px; align-items: center; gap: clamp(14px, 2vw, 28px); padding: 16px clamp(14px, 2vw, 24px); background: none; border: none; color: #fff; font: inherit; text-align: left; transition: background 0.2s; }
        .s-page button.lf-line { cursor: pointer; }
        .s-page button.lf-line:hover, .s-page .lf-row.is-open .lf-line { background: var(--s-card-2); }
        .lf-date { display: flex; flex-direction: column; align-items: center; gap: 4px; }
        .lf-date b { font-family: var(--fd); font-weight: 700; font-size: 1.7rem; line-height: 1; }
        .lf-date span { font-size: 0.6rem; font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase; color: var(--s-mute); }
        .lf-what { min-width: 0; display: flex; flex-direction: column; gap: 5px; }
        .lf-meet { font-size: 0.98rem; font-weight: 700; line-height: 1.3; overflow-wrap: anywhere; }
        .lf-meta { font-size: 0.8rem; line-height: 1.4; color: var(--s-mute); }
        .lf-meta em { font-style: normal; margin-right: 8px; padding: 1px 7px; border: 1px solid var(--s-line-2); color: var(--s-dim); font-size: 0.72rem; white-space: nowrap; }
        .lf-nums { display: grid; grid-template-columns: repeat(3, 62px) 74px; gap: 14px; }
        .lf-n { display: flex; flex-direction: column; gap: 4px; font-family: var(--fd); font-weight: 600; font-size: 1.15rem; line-height: 1; color: var(--s-dim); font-variant-numeric: tabular-nums; }
        .lf-n small { display: flex; align-items: center; gap: 5px; height: 12px; font-family: var(--fm); font-size: 0.54rem; font-weight: 800; letter-spacing: 0.2em; color: var(--s-mute); }
        .lf-n.is-none { color: var(--s-faint); }
        .lf-n--total { color: #fff; font-weight: 700; font-size: 1.35rem; }
        .lf-pr { padding: 2px 3px; font-style: normal; font-family: var(--fm); font-size: 0.5rem; font-weight: 800; letter-spacing: 0.06em; line-height: 1; background: var(--s-accent-ink); color: #fff; }
        .lf-place { justify-self: end; min-width: 44px; height: 36px; padding: 0 6px; display: inline-flex; align-items: center; justify-content: center; font-family: var(--fd); font-weight: 700; font-size: 1rem; color: var(--s-dim); border: 1px solid var(--s-line-2); }
        .lf-place--1 { background: var(--s-accent-ink); border-color: var(--s-accent-ink); color: #fff; }
        .lf-place--2, .lf-place--3 { border-color: #fff; color: #fff; }
        .lf-chev { color: var(--s-mute); transition: transform 0.3s var(--s-ease); }
        .lf-row.is-open .lf-chev { transform: rotate(180deg); }
        .lf-detail { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 18px 32px; padding: 18px clamp(14px, 2vw, 24px) 22px; border-top: 1px solid var(--s-line); }
        .lf-atts { display: flex; flex-direction: column; gap: 8px; }
        .lf-att { display: grid; grid-template-columns: 92px repeat(3, 76px); align-items: center; gap: 6px; }
        .lf-att-l { font-size: 0.6rem; font-weight: 800; letter-spacing: 0.2em; color: var(--s-mute); }
        .lf-try { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 34px; border: 1px solid var(--s-line-2); font-family: var(--fd); font-weight: 600; font-size: 1rem; color: var(--s-dim); font-variant-numeric: tabular-nums; }
        .lf-try small { font-family: var(--fm); font-size: 0.64rem; color: var(--s-mute); }
        .lf-try--best { border-color: #fff; color: #fff; }
        .lf-try--best:has(small) { grid-column: span 2; }
        .lf-try--miss { border-style: dashed; color: var(--s-mute); }
        .lf-detail-r { display: flex; align-items: center; gap: 24px; }
        .lf-glp { display: flex; align-items: baseline; gap: 10px; font-family: var(--fd); font-weight: 700; font-size: 1.3rem; color: #fff; }
        .lf-glp small { font-family: var(--fm); font-size: 0.6rem; font-weight: 800; letter-spacing: 0.2em; color: var(--s-mute); }
        .lf-off { text-decoration: none; }
        .s-page .lf-source { margin: clamp(28px, 4vh, 44px) 0 0; font-size: 0.78rem; color: var(--s-mute); }
        .lf-source a { color: var(--s-dim); text-decoration: underline; text-underline-offset: 3px; }
        .lf-source a:hover { color: #fff; }

        /* ══ državni rekordi ══════════════════════════════════════ */
        .lf-stats--rec { margin: 0 0 clamp(24px, 4vh, 40px); grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .lf-recs--more { border-top: none; }
        .lf-rec { display: grid; grid-template-columns: 56px minmax(0, 1fr) auto 104px; align-items: center; gap: clamp(14px, 2vw, 28px); padding: 16px clamp(14px, 2vw, 24px); }
        .lf-rec + .lf-rec { border-top: 1px solid var(--s-line); }
        .lf-rec .lf-date b { font-size: 1.25rem; }
        .lf-rec-l { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-family: var(--fd); font-weight: 700; font-size: 1.15rem; letter-spacing: 0.02em; line-height: 1.1; color: #fff; }
        .lf-rec-l em { font-style: normal; font-family: var(--fm); padding: 1px 7px; border: 1px solid var(--s-line-2); color: var(--s-dim); font-size: 0.66rem; font-weight: 600; letter-spacing: 0; white-space: nowrap; }
        .lf-rec-c { font-size: 0.86rem; font-weight: 700; color: #fff; }
        .lf-rec-p { font-size: 0.8rem; line-height: 1.45; color: var(--s-dim); }
        .lf-nw { white-space: nowrap; }
        .lf-rec-p b { margin-right: 6px; font-family: var(--fm); font-size: 0.56rem; font-weight: 800; letter-spacing: 0.2em; color: var(--s-mute); }
        .lf-rec-kg { display: flex; align-items: baseline; justify-content: flex-end; font-size: clamp(1.6rem, 2.6vw, 2.2rem); color: var(--s-dim); }
        .lf-rec.is-standing .lf-rec-kg { color: #fff; }
        .lf-rec-kg small { margin-left: 5px; font-family: var(--fm); font-size: 0.72rem; font-weight: 700; color: var(--s-mute); }
        .lf-rec-s { justify-self: end; padding: 6px 9px; font-size: 0.56rem; font-weight: 800; letter-spacing: 0.2em; white-space: nowrap; color: var(--s-mute); border: 1px solid var(--s-line-2); }
        .lf-rec.is-standing .lf-rec-s { background: var(--s-accent-ink); border-color: var(--s-accent-ink); color: #fff; }
        .lf-dr { padding: 1px 3px; font-style: normal; font-family: var(--fm); font-size: 0.5rem; font-weight: 800; letter-spacing: 0.06em; line-height: 1; border: 1px solid #fff; color: #fff; }

        /* ══ prethodni / sljedeći ═════════════════════════════════ */
        .lf-pn { display: grid; grid-template-columns: 1fr 1fr; border-top: 1px solid var(--s-line); }
        .lf-pn a { display: flex; flex-direction: column; gap: 12px; padding: clamp(22px, 4vh, 44px) var(--s-pad-x); color: #fff; text-decoration: none; transition: background 0.25s; min-width: 0; }
        .lf-pn a:last-child { align-items: flex-end; text-align: right; border-left: 1px solid var(--s-line); }
        .lf-pn a:hover { background: var(--s-card); }
        .lf-pn span { display: inline-flex; align-items: center; gap: 10px; font-size: 0.6rem; font-weight: 800; letter-spacing: 0.24em; color: var(--s-mute); }
        .lf-pn b { font-family: var(--fd); font-weight: 700; font-size: clamp(1.2rem, 2.8vw, 2.2rem); line-height: 1.15; text-transform: uppercase; }

        @media (max-width: 1000px) {
          .lf-nums { grid-template-columns: repeat(3, 54px) 66px; gap: 10px; }
          .lf-best { grid-template-columns: minmax(0, 1fr); }
        }
        @media (max-width: 900px) {
          .lf-hero { min-height: 0; }
          .lf-hero-in { grid-template-columns: minmax(0, 1fr); gap: 36px; }
          .lf-title { font-size: clamp(2.4rem, calc(160vw / var(--len)), 7rem); }
          .lf-stage { justify-self: center; }
        }
        @media (max-width: 760px) {
          .s-page section.lf-hero { padding: calc(var(--s-nav) + 22px) 20px 40px !important; }
          .s-page .lf-line { grid-template-columns: 40px minmax(0, 1fr) auto 16px; gap: 12px; }
          .lf-nums { grid-column: 1 / -1; grid-row: 2; grid-template-columns: repeat(4, minmax(0, 1fr)); padding-top: 12px; border-top: 1px solid var(--s-line); }
          .lf-hl { grid-template-columns: minmax(0, 1fr); }
          .lf-stats { grid-template-columns: 1fr 1fr; }
          .lf-stat:nth-child(3) { border-left: none; padding-left: 0; }
          .lf-stat:nth-child(n+3) { border-top: 1px solid var(--s-line-2); }
          .lf-stats--rec { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .lf-stats--rec .lf-stat:nth-child(3) { border-left: 1px solid var(--s-line-2); padding-left: clamp(14px, 2vw, 28px); }
          .lf-stats--rec .lf-stat:nth-child(n+3) { border-top: none; }
          /* disciplina i kilaža u prvom redu, natjecanje punom širinom ispod */
          .lf-rec { grid-template-columns: 50px minmax(0, 1fr) auto; gap: 6px 12px; align-items: start; }
          .lf-rec .lf-date { padding-top: 2px; }
          .lf-rec .lf-date span { white-space: nowrap; letter-spacing: 0.06em; }
          .lf-rec .lf-what { display: contents; }
          .lf-rec-l { grid-column: 2; grid-row: 1; align-self: center; }
          .lf-rec-kg { grid-column: 3; grid-row: 1; }
          .lf-rec .lf-date { grid-row: 1 / 6; }
          .lf-rec-c { grid-column: 2 / -1; grid-row: 2; }
          .lf-rec .lf-meta { grid-column: 2 / -1; grid-row: 3; }
          .lf-rec-p { grid-column: 2 / -1; grid-row: 4; }
          .lf-rec-s { grid-column: 2 / -1; grid-row: 5; justify-self: start; margin-top: 4px; padding: 4px 7px; }
        }
        @media (max-width: 560px) {
          .lf-back { margin-bottom: 22px; font-size: 0.58rem; }
          .lf-title .s-outline { -webkit-text-stroke-width: 1.5px; }
          .lf-btns { gap: 10px; margin-top: 18px; }
          .lf-btns .s-btn { flex: 1 1 auto; padding: 0 10px; gap: 8px; font-size: 0.62rem; letter-spacing: 0.08em; }
          .lf-hero-in { gap: 26px; }
          .lf-stage { max-width: 270px; }
          .lf-tag--mark { left: -20px; bottom: -22px; }
          .lf-tag:not(.lf-tag--mark) { left: -14px; bottom: 18px; }
          .lf-tag { padding: 10px 14px 10px 12px; }
          .lf-total { padding: 20px 18px; }
          .lf-total-n { font-size: 4rem; margin-top: 8px; }
          .lf-total-g { padding-top: 14px; }
          .lf-total-g b { font-size: 1.6rem; }
          .lf-lift { padding: 14px 16px; gap: 6px 14px; }
          .lf-lift-h { flex-direction: column; }
          .lf-lift-n { font-size: 2.3rem; }
          .lf-lift-n small { margin-left: 5px; font-size: 0.8rem; }
          .lf-lift-m { font-size: 0.78rem; }
          .lf-stat { padding: 14px 14px 16px; }
          .lf-stat-n { font-size: 2.2rem; }
          .lf-stat-l { margin-top: 8px; font-size: 0.56rem; letter-spacing: 0.2em; }
          .lf-metrics { gap: 6px; }
          .lf-metrics .s-chip { flex: 1 1 auto; justify-content: center; padding: 0 8px; }
          .lf-chart { padding: 16px 12px; }
          .lf-sum { gap: 12px 22px; justify-content: space-between; margin-bottom: 12px; }
          .lf-key { margin: 0; flex: 1 0 100%; font-size: 0.72rem; }
          .lf-sum > div:not(.lf-key) span { font-size: 0.5rem; letter-spacing: 0.16em; }
          .lf-sum b { font-size: 1.4rem; }
          .s-page .lf-line { padding: 14px; }
          .lf-meet { font-size: 0.9rem; }
          .lf-meta { font-size: 0.74rem; }
          .lf-atts { width: 100%; }
          .lf-att { grid-template-columns: 70px repeat(3, minmax(0, 1fr)); }
          .lf-att-l { font-size: 0.54rem; letter-spacing: 0.14em; }
          .s-page .lf-all { width: 100%; }
          .lf-pn a { padding: 20px; gap: 8px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .lf-t > span, .lf-up, .lf-sky { animation: none; }
          .lf-share b { transition: none; }
        }
      `}</style>
    </div>
  )
}
