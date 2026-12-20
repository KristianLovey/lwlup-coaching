'use client'

// Pregled treninga u adminu: mjesečni kalendar liftera i detalji odabranog dana.
// Samo prikaz: podaci i stanje (odabrani dan, mjesec) dolaze iz AthleteOverview.
import React from 'react'
import { ChevronLeft, ChevronRight, Trophy, MessageSquare, Check, CalendarDays } from 'lucide-react'
import './training-calendar.css'

type Phase = { id: string; label: string; start_date: string; end_date: string; color: string }
type MonthView = { y: number; m: number }

const MONTHS = ['Siječanj', 'Veljača', 'Ožujak', 'Travanj', 'Svibanj', 'Lipanj', 'Srpanj', 'Kolovoz', 'Rujan', 'Listopad', 'Studeni', 'Prosinac']
const WEEKDAYS = ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned']
const WEEKDAY_LONG = ['Nedjelja', 'Ponedjeljak', 'Utorak', 'Srijeda', 'Četvrtak', 'Petak', 'Subota']

const pad2 = (n: number) => String(n).padStart(2, '0')
const dayKey = (v: unknown) => String(v).slice(0, 10)
const woDone = (wo: any) => !!(wo?.completed || (wo?.workout_exercises ?? []).some((we: any) => (we.set_logs ?? []).some((s: any) => s.completed)))
const planText = (we: any) => (we.planned_sets || we.planned_reps)
  ? `${we.planned_sets ?? '—'}×${we.planned_reps ?? '—'}${we.planned_weight_kg ? ` · ${we.planned_weight_kg} kg` : ''}`
  : ''

export function TrainingCalendar({
  workoutLogs, bwLogs, nutLogs, waterLogs, wbLogs, suppLogs, phases, competitionSel,
  selectedDay, setSelectedDay, calViewDate, setCalViewDate, todayStr,
}: {
  workoutLogs: any[]; bwLogs: any[]; nutLogs: any[]; waterLogs: any[]; wbLogs: any[]; suppLogs: any[]
  phases: Phase[]
  competitionSel: { name: string; date: string; location?: string } | null
  selectedDay: string | null
  setSelectedDay: (d: string | null) => void
  calViewDate: MonthView
  setCalViewDate: React.Dispatch<React.SetStateAction<MonthView>>
  todayStr: string
}) {
  const { y, m } = calViewDate
  const daysInMonth = new Date(y, m + 1, 0).getDate()
  const startOffset = (new Date(y, m, 1).getDay() + 6) % 7
  const cellCount = Math.ceil((startOffset + daysInMonth) / 7) * 7
  const monthPrefix = `${y}-${pad2(m + 1)}`

  const woByDate: Record<string, any> = {}
  for (const wo of workoutLogs) woByDate[wo.workout_date] = wo
  const bwByDate: Record<string, any> = {}
  for (const l of bwLogs) bwByDate[l.date] = l
  const calByDate: Record<string, any> = {}
  for (const l of nutLogs) calByDate[l.date] = l
  const waterByDate: Record<string, number> = {}
  for (const l of waterLogs) { const k = dayKey(l.log_date); waterByDate[k] = (waterByDate[k] ?? 0) + Number(l.amount_ml) }
  const wbByDate: Record<string, any> = {}
  for (const l of wbLogs) wbByDate[dayKey(l.log_date)] = l
  const suppByDate: Record<string, any[]> = {}
  for (const l of suppLogs) { const k = dayKey(l.log_date); (suppByDate[k] ??= []).push(l) }

  const phasesFor = (d: string) => phases.filter(ph => d >= ph.start_date && d <= ph.end_date)
  const monthWos = Object.keys(woByDate).filter(d => d.startsWith(monthPrefix))
  const monthDone = monthWos.filter(d => woDone(woByDate[d])).length

  const shiftMonth = (delta: number) => setCalViewDate(({ y, m }) => {
    const t = m + delta
    return { y: y + Math.floor(t / 12), m: ((t % 12) + 12) % 12 }
  })
  const goToday = () => {
    const [ty, tm] = todayStr.split('-').map(Number)
    setCalViewDate({ y: ty, m: tm - 1 })
    setSelectedDay(todayStr)
  }

  const selWo = selectedDay ? woByDate[selectedDay] : null
  const selBw = selectedDay ? bwByDate[selectedDay] : null
  const selCal = selectedDay ? calByDate[selectedDay] : null
  const selWater = selectedDay ? waterByDate[selectedDay] : null
  const selWb = selectedDay ? wbByDate[selectedDay] : null
  const selSupps = selectedDay ? (suppByDate[selectedDay] ?? []) : []
  const selDate = selectedDay ? new Date(selectedDay + 'T12:00:00') : null
  const hasDayStats = !!selBw || !!selCal || (selWater != null && selWater > 0)
  const dayIsEmpty = !hasDayStats && !selWo && !selWb && selSupps.length === 0

  return (
    <div className="tov-wrap">
      <div className="tov">
        {/* ── Kalendar ── */}
        <section className="os-panel tov-cal" aria-label="Kalendar treninga">
          <header className="tov-head">
            <div className="tov-head-l">
              <div className="tov-eyebrow">Kalendar treninga</div>
              <h3 className="tov-month">{MONTHS[m]} <span>{y}</span></h3>
              <div className="tov-meta">
                {monthWos.length > 0
                  ? <><b>{monthDone}</b> / {monthWos.length} treninga odrađeno</>
                  : 'Nema treninga u ovom mjesecu.'}
              </div>
            </div>
            <div className="tov-nav">
              <button type="button" onClick={() => shiftMonth(-1)} aria-label="Prethodni mjesec"><ChevronLeft size={17} /></button>
              <button type="button" className="today" onClick={goToday}>Danas</button>
              <button type="button" onClick={() => shiftMonth(1)} aria-label="Sljedeći mjesec"><ChevronRight size={17} /></button>
            </div>
          </header>

          <div className="tov-wd" aria-hidden>{WEEKDAYS.map(d => <span key={d}>{d}</span>)}</div>

          <div className="tov-grid" key={monthPrefix}>
            {Array.from({ length: cellCount }, (_, ci) => {
              const dayNum = ci - startOffset + 1
              if (dayNum < 1 || dayNum > daysInMonth) return <div key={ci} className="tov-cell blank" aria-hidden />
              const dateStr = `${monthPrefix}-${pad2(dayNum)}`
              const wo = woByDate[dateStr]
              const done = wo && woDone(wo)
              const woState = !wo ? '' : done ? 'done' : dateStr < todayStr ? 'missed' : 'planned'
              const ph = phasesFor(dateStr)[0]
              const isSel = selectedDay === dateStr
              const isToday = dateStr === todayStr
              const isComp = competitionSel?.date === dateStr
              const marks = [
                bwByDate[dateStr] && 'bw',
                calByDate[dateStr] && 'kal',
                waterByDate[dateStr] && 'voda',
                wbByDate[dateStr] && 'wb',
              ].filter(Boolean) as string[]
              const label = [
                `${dayNum}. ${m + 1}.`,
                woState === 'done' ? `odrađen trening${wo.day_name ? ` (${wo.day_name})` : ''}` : woState === 'missed' ? `neodrađen trening${wo.day_name ? ` (${wo.day_name})` : ''}` : woState === 'planned' ? `planiran trening${wo.day_name ? ` (${wo.day_name})` : ''}` : '',
                ph ? ph.label : '', isComp ? 'natjecanje' : '',
              ].filter(Boolean).join(' · ')
              return (
                <button key={ci} type="button"
                  className={'tov-cell' + (isSel ? ' sel' : '') + (isToday ? ' today' : '') + (ph ? ' phase' : '')}
                  style={{ '--i': ci, ...(ph ? { '--ph': ph.color } : {}) } as React.CSSProperties}
                  onClick={() => setSelectedDay(isSel ? null : dateStr)}
                  aria-pressed={isSel} aria-label={label} title={label}>
                  <span className="tov-top">
                    <span className="d">{dayNum}</span>
                    {isComp && <Trophy size={13} className="tov-trophy" />}
                  </span>
                  <span className="tov-marks">{marks.map(k => <i key={k} className={k} />)}</span>
                  {woState
                    ? <span className={'tov-wo ' + woState}><b>{wo.day_name || 'Trening'}</b></span>
                    : <span className="tov-wo none" />}
                </button>
              )
            })}
          </div>

          <footer className="tov-legend">
            <span><i className="wo done" />Odrađen trening</span>
            <span><i className="wo missed" />Neodrađen</span>
            <span><i className="wo planned" />Planiran</span>
            <span><i className="sq bw" />Tjelesna težina</span>
            <span><i className="sq kal" />Kalorije</span>
            <span><i className="sq voda" />Voda</span>
            <span><i className="sq wb" />Wellbeing</span>
            {phases.map(ph => (
              <span key={ph.id}><i className="bar" style={{ '--ph': ph.color } as React.CSSProperties} />{ph.label}</span>
            ))}
            {competitionSel && <span><Trophy size={13} className="tov-trophy" />Natjecanje</span>}
          </footer>
        </section>

        {/* ── Odabrani dan ── */}
        <section className="os-panel tov-day" aria-label="Odabrani dan">
          {!selectedDay || !selDate ? (
            <div className="tov-pick">
              <CalendarDays size={22} />
              <span>Odaberi dan u kalendaru.</span>
            </div>
          ) : (
            <div className="tov-body" key={selectedDay}>
              <header className="tov-day-head">
                <div className="tov-eyebrow">Odabrani dan</div>
                <h3 className="tov-day-title">
                  {WEEKDAY_LONG[selDate.getDay()]} <span>{selDate.getDate()}. {selDate.getMonth() + 1}. {selDate.getFullYear()}.</span>
                </h3>
                {selWo && (
                  <div className={'tov-status ' + (selWo.completed ? 'done' : 'open')}>
                    {selWo.completed ? <Check size={13} /> : <span className="ring" />}
                    {selWo.completed ? 'Odrađeno' : 'Nije završeno'}
                    {(selWo.day_name || selWo.completion_date) && (
                      <small>
                        {selWo.day_name ?? ''}
                        {selWo.day_name && selWo.completion_date ? ' · ' : ''}
                        {selWo.completion_date ? new Date(selWo.completion_date).toLocaleString('hr-HR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}
                      </small>
                    )}
                  </div>
                )}
              </header>

              {hasDayStats && (
                <div className="tov-stats">
                  {selBw && <div><div className="k">Težina</div><div className="v">{selBw.weight_kg}<small>kg</small></div></div>}
                  {selCal && <div><div className="k">Kalorije</div><div className="v">{selCal.calories}<small>kcal</small></div></div>}
                  {selWater != null && selWater > 0 && <div><div className="k">Voda</div><div className="v">{(selWater / 1000).toFixed(1)}<small>L</small></div></div>}
                </div>
              )}

              {selWo && (() => {
                const exercises = (selWo.workout_exercises ?? []).slice().sort((a: any, b: any) => a.exercise_order - b.exercise_order)
                return (
                  <div className="tov-block">
                    <div className="tov-sub"><span>Trening</span><span>{exercises.length} {exercises.length === 1 ? 'vježba' : exercises.length < 5 && exercises.length > 1 ? 'vježbe' : 'vježbi'}</span></div>
                    {exercises.length === 0 ? <div className="tov-none">Trening nema upisanih vježbi.</div> : (
                      <ol className="tov-ex">
                        {exercises.map((we: any, i: number) => {
                          const allSets: any[] = (we.set_logs ?? []).slice().sort((a: any, b: any) => a.set_number - b.set_number)
                          const doneSets = allSets.filter((s: any) => s.completed && s.weight_kg)
                          const topSetNum = allSets.find((s: any) => s.is_top_set)?.set_number
                          const plan = planText(we)
                          return (
                            <li key={we.id}>
                              <span className="ix">{pad2(i + 1)}</span>
                              <div className={'nm' + (doneSets.length ? '' : ' dim')}>
                                <span className="t">{we.exercise?.name ?? '—'}</span>
                                {plan && <span className="tov-plan">{plan}</span>}
                              </div>
                              {doneSets.length > 0 && (
                                <div className="tov-sets">
                                  {doneSets.map((s: any) => (
                                    <span key={s.set_number} className={'tov-set' + (s.set_number === topSetNum ? ' top' : '')} title={s.set_number === topSetNum ? 'Top set' : `Serija ${s.set_number}`}>
                                      {s.weight_kg}×{s.reps}{s.rpe ? <i>@{s.rpe}</i> : null}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {we.actual_note && <p className="tov-note"><MessageSquare size={13} />{we.actual_note}</p>}
                            </li>
                          )
                        })}
                      </ol>
                    )}
                  </div>
                )
              })()}

              {selWb && (
                <div className="tov-block">
                  <div className="tov-sub"><span>Wellbeing</span></div>
                  <div className="tov-stats inset">
                    {selWb.sleep_hours != null && <div><div className="k">San</div><div className="v">{selWb.sleep_hours}<small>h</small></div></div>}
                    {selWb.stress_level != null && (
                      <div><div className="k">Stres</div>
                        <div className={'v ' + (selWb.stress_level > 7 ? 'high' : selWb.stress_level > 4 ? 'mid' : 'ok')}>{selWb.stress_level}<small>/10</small></div>
                      </div>
                    )}
                    {selWb.caffeine_mg != null && <div><div className="k">Kofein</div><div className="v">{selWb.caffeine_mg}<small>mg</small></div></div>}
                  </div>
                  {selWb.notes && <p className="tov-quote">„{selWb.notes}“</p>}
                </div>
              )}

              {selSupps.length > 0 && (
                <div className="tov-block">
                  <div className="tov-sub"><span>Suplementi</span></div>
                  <div className="tov-supps">
                    {selSupps.map((s: any, i: number) => <span key={i}>{s.name}{s.amount != null ? ` · ${s.amount}${s.unit ?? ''}` : ''}</span>)}
                  </div>
                </div>
              )}

              {dayIsEmpty && <div className="tov-none pad">Nema podataka za ovaj dan.</div>}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
