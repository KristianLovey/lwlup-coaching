'use client'
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, ArrowRight, Send, Check } from 'lucide-react'
import { CONSENT, CONSENT_VERSION } from '@/lib/legal'
import StarSky from '@/app/components/site/StarSky'
import { COACHES, coachBySlug } from '@/lib/coaching'
import { DateField } from '@/components/ui/date-field'
import '@/app/site.css'

// ── Types ──────────────────────────────────────────────────────────
type FormData = {
  full_name: string; email: string; phone_number: string; age: string; gender: string; bodyweight: string
  experience: string; days_per_week: string; has_competed: string
  squat: string; bench: string; deadlift: string
  training_style: string; program_history: string; session_duration: string
  nutrition_quality: string; supplements: string; equipment: string
  recovery_habits: string; coaching_history: string
  goals: string; injuries: string; additional: string
  chosen_coach: string
  // Učlanjenje u klub
  citizenship: string; residence: string; birth_date: string
  category: string; comp_total: string; competitions: string; current_club: string
}

const EMPTY: FormData = {
  full_name: '', email: '', phone_number: '', age: '', gender: '', bodyweight: '',
  experience: '', days_per_week: '', has_competed: '',
  squat: '', bench: '', deadlift: '',
  training_style: '', program_history: '', session_duration: '',
  nutrition_quality: '', supplements: '', equipment: '',
  recovery_habits: '', coaching_history: '',
  goals: '', injuries: '', additional: '',
  chosen_coach: '',
  citizenship: '', residence: '', birth_date: '',
  category: '', comp_total: '', competitions: '', current_club: '',
}

// Svaki korak mora stati na jedan ekran bez skrolanja: što ne stane, ide u zaseban korak.
// Koraci se prepoznaju po imenu (ne po rednom broju), pa se popis smije mijenjati.
const BASE_STEPS = ['OSOBNO', 'TRENING', 'PRs', 'CILJEVI', 'PRIVOLA']
const ADVANCED_STEPS = ['OSOBNO', 'TRENING', 'PRs', 'NAPREDNI', 'PROGRAMI', 'NAVIKE', 'OPREMA', 'CILJEVI', 'PRIVOLA']
const CLUB_STEPS = ['OSOBNO', 'KATEGORIJA', 'NATJECANJA', 'PRIVOLA']
// Koraci koje dobiva samo napredni lifter (oznaka EXTRA u popisu koraka)
const EXTRA_STEPS: readonly string[] = ['NAPREDNI', 'PROGRAMI', 'NAVIKE', 'OPREMA']

// Polja koja postoje samo u obrascu za klub — ne šalju se u trenerski upitnik
const CLUB_ONLY_KEYS: readonly string[] = ['citizenship', 'residence', 'birth_date', 'category', 'comp_total', 'competitions', 'current_club']

// Težinske kategorije — iste kao na naslovnici
const WEIGHT_CLASSES = [
  { sex: 'M', label: 'MUŠKARCI', cats: ['-59', '-66', '-74', '-83', '-93', '-105', '-120', '+120'] },
  { sex: 'Ž', label: 'ŽENE',     cats: ['-47', '-52', '-57', '-63', '-69', '-76', '-84', '+84'] },
] as const

// Dob iz datuma rođenja (YYYY-MM-DD); null ako datum nije ispravan ili je u budućnosti
const ageFromBirthDate = (iso: string): number | null => {
  const d = new Date(iso + 'T00:00:00')
  const now = new Date()
  if (isNaN(d.getTime()) || d > now) return null
  let a = now.getFullYear() - d.getFullYear()
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--
  return a
}

// ── Validation helpers ─────────────────────────────────────────────
const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())
const isValidPhone = (v: string) => !v.trim() || /^[0-9\s\+\-\(\)]{6,20}$/.test(v.trim())

// Parse comma-or-dot decimal string → number
const parseWeight = (v: string): number => {
  const normalized = v.replace(',', '.')
  return parseFloat(normalized)
}

// Check lift value: must be > 0 and a multiple of 0.5
const isValidLift = (v: string): boolean => {
  if (!v.trim()) return false
  const n = parseWeight(v)
  if (isNaN(n) || n <= 0) return false
  return Math.round(n * 2) === n * 2 // multiple of 0.5
}

// Allow only digits, one comma or dot, max one decimal place that's 0 or 5
const filterLiftInput = (raw: string): string => {
  // Allow digits, comma, dot — strip everything else
  let v = raw.replace(/[^0-9.,]/g, '')
  // Only one decimal separator
  const firstComma = v.indexOf(',')
  const firstDot = v.indexOf('.')
  if (firstComma !== -1 && firstDot !== -1) {
    // Keep whichever came first, remove the other
    if (firstComma < firstDot) v = v.replace(/\./g, '')
    else v = v.replace(/,/g, '')
  }
  // Max one separator
  const sep = v.includes(',') ? ',' : v.includes('.') ? '.' : null
  if (sep) {
    const parts = v.split(sep)
    v = parts[0] + sep + (parts.slice(1).join(''))
    // Max 1 decimal digit
    if (parts[1] !== undefined) v = parts[0] + sep + parts[1].slice(0, 1)
  }
  return v
}

// Compute total respecting 0.5 increments
const computeTotal = (s: string, b: string, d: string): number | null => {
  if (!s || !b || !d) return null
  const vals = [parseWeight(s), parseWeight(b), parseWeight(d)]
  if (vals.some(isNaN)) return null
  const t = vals.reduce((a, c) => a + c, 0)
  return Math.round(t * 2) / 2 // round to nearest 0.5
}

// ── Animated counter ───────────────────────────────────────────────
function Counter({ value }: { value: number }) {
  const [display, setDisplay] = useState(0)
  const prev = useRef(0)
  useEffect(() => {
    const start = prev.current
    const diff = value - start
    if (diff === 0) return
    const duration = 600
    const startTime = performance.now()
    const tick = (now: number) => {
      const t = Math.min((now - startTime) / duration, 1)
      const ease = 1 - Math.pow(1 - t, 3)
      const raw = start + diff * ease
      // Display in 0.5 increments
      setDisplay(Math.round(raw * 2) / 2)
      if (t < 1) requestAnimationFrame(tick)
      else prev.current = value
    }
    requestAnimationFrame(tick)
  }, [value])
  // Show .5 only if needed
  return <>{display % 1 === 0 ? display : display.toFixed(1).replace('.', ',')}</>
}

// ── Okvir privole ──────────────────────────────────────────────────
// Nativni <input type="checkbox"> u <label>: dolazi s fokusom, tipkom razmak i
// čitačem ekrana besplatno, pa se ne gradi vlastiti okvir kao drugdje u obrascu.
function ConsentCheck({ id, checked, onChange, children }: {
  id: string; checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode
}) {
  return (
    <label htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  )
}

export default function SurveyPage() {
  const [showIntro, setShowIntro] = useState(true)
  const [step, setStep] = useState(0)
  const [dir, setDir] = useState<1 | -1>(1)
  const [animating, setAnimating] = useState(false)
  const [form, setForm] = useState<FormData>(EMPTY)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  // Field-level errors
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof FormData, string>>>({})
  const contentRef = useRef<HTMLDivElement>(null)

  // Što osoba prijavljuje: učlanjenje u klub ili trenerstvo kod Waltera
  const [mode, setMode] = useState<'club' | 'coaching' | ''>('')
  const isClub = mode === 'club'
  const coach = COACHES.find(c => c.name === form.chosen_coach)

  // Dolazak s profila trenera (/survey?trener=walter): odmah trenerski upitnik za tog trenera
  useEffect(() => {
    const picked = coachBySlug(new URLSearchParams(window.location.search).get('trener'))
    if (!picked) return
    setMode('coaching')
    setForm(p => ({ ...p, chosen_coach: picked.name }))
    setShowIntro(false)
  }, [])
  const isAdvanced = !isClub && form.experience === 'Napredni'
  const STEPS = isClub ? CLUB_STEPS : isAdvanced ? ADVANCED_STEPS : BASE_STEPS
  const cur = STEPS[step]

  // Ulazak u obrazac i svaki novi korak počinju od vrha: inače stranica ostane
  // skrolana s uvoda pa oznaka koraka i naslov završe iznad ekrana
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }) }, [step, showIntro])

  const set = (k: keyof FormData, v: string) => {
    setForm(p => ({ ...p, [k]: v }))
    // Clear error on change
    if (fieldErrors[k]) setFieldErrors(p => ({ ...p, [k]: undefined }))
  }

  const setLift = (k: keyof FormData, raw: string) => {
    set(k, filterLiftInput(raw))
  }

  // Validate step 0 fields and return whether valid
  const validateStep0 = (): boolean => {
    const errs: Partial<Record<keyof FormData, string>> = {}
    if (!form.full_name.trim()) errs.full_name = 'Unesi ime i prezime'
    if (!form.email.trim()) errs.email = 'Unesi email adresu'
    else if (!isValidEmail(form.email)) errs.email = 'Email nije ispravan (npr. ime@domena.com)'
    if (form.phone_number && !isValidPhone(form.phone_number)) errs.phone_number = 'Telefon smije sadržavati samo brojeve'
    if (!form.age.trim() || isNaN(Number(form.age)) || Number(form.age) < 10 || Number(form.age) > 100) errs.age = 'Unesi ispravnu dob'
    if (!form.gender) errs.gender = 'Odaberi spol'
    if (!form.bodyweight.trim() || isNaN(Number(form.bodyweight)) || Number(form.bodyweight) <= 0) errs.bodyweight = 'Unesi ispravnu težinu'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const validateStep2 = (): boolean => {
    const errs: Partial<Record<keyof FormData, string>> = {}
    ;(['squat', 'bench', 'deadlift'] as const).forEach(k => {
      if (!form[k].trim()) {
        errs[k] = 'Unesi vrijednost'
      } else if (!isValidLift(form[k])) {
        errs[k] = 'Mora biti > 0, u koracima od 0,5 kg'
      }
    })
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  // ── Učlanjenje u klub ─────────────────────────────────────────
  const validateClubStep0 = (): boolean => {
    const errs: Partial<Record<keyof FormData, string>> = {}
    if (!form.full_name.trim()) errs.full_name = 'Unesi ime i prezime'
    if (!form.birth_date) errs.birth_date = 'Unesi datum rođenja'
    else {
      const a = ageFromBirthDate(form.birth_date)
      if (a === null || a < 10 || a > 100) errs.birth_date = 'Datum rođenja nije ispravan'
    }
    if (!form.citizenship.trim()) errs.citizenship = 'Unesi državljanstvo'
    if (!form.residence.trim()) errs.residence = 'Unesi mjesto prebivališta'
    if (!form.email.trim()) errs.email = 'Unesi email adresu'
    else if (!isValidEmail(form.email)) errs.email = 'Email nije ispravan (npr. ime@domena.com)'
    if (!form.phone_number.trim()) errs.phone_number = 'Unesi broj mobitela'
    else if (!isValidPhone(form.phone_number)) errs.phone_number = 'Mobitel smije sadržavati samo brojeve'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const validateClubStep1 = (): boolean => {
    const errs: Partial<Record<keyof FormData, string>> = {}
    if (!form.category) errs.category = 'Odaberi kategoriju'
    const comps = Number(form.competitions)
    if (form.competitions.trim() === '' || !Number.isInteger(comps) || comps < 0) errs.competitions = 'Unesi broj natjecanja (0 ako se još nisi natjecao/la)'
    // Total je obavezan samo onome tko se već natjecao
    if (form.comp_total.trim() ? !isValidLift(form.comp_total) : comps > 0) errs.comp_total = 'Unesi natjecateljski total (u koracima od 0,5 kg)'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  const canNext = () => {
    switch (cur) {
      case 'OSOBNO': return isClub
        ? !!(form.full_name && form.birth_date && form.citizenship && form.residence && form.email && form.phone_number)
        : !!(form.full_name && form.email && form.age && form.gender && form.bodyweight)
      case 'TRENING': return !!(form.experience && form.days_per_week)
      case 'PRs': return !!(form.squat && form.bench && form.deadlift)
      case 'NAPREDNI': return !!form.training_style
      case 'NAVIKE': return !!form.nutrition_quality
      case 'KATEGORIJA': return !!form.category
      case 'NATJECANJA': return !!form.competitions
      default: return true
    }
  }

  const navigate = (newStep: number) => {
    if (animating) return
    // Run validation before proceeding forward
    if (newStep > step) {
      if (cur === 'OSOBNO' && !(isClub ? validateClubStep0() : validateStep0())) return
      if (cur === 'PRs' && !validateStep2()) return
      if (cur === 'NATJECANJA' && !validateClubStep1()) return
    }
    setDir(newStep > step ? 1 : -1)
    setAnimating(true)
    setTimeout(() => {
      setStep(newStep)
      setAnimating(false)
    }, 320)
  }

  // ── Privola ────────────────────────────────────────────────────
  // Opća privola traži se uvijek. Zdravstveni podaci (čl. 9. GDPR-a) i
  // maloljetnost traže zasebnu, izričitu potvrdu, pa se ta dva okvira pojavljuju
  // samo kad su stvarno potrebna — izričita privola na zalihu ne vrijedi.
  const [consent, setConsent] = useState(false)
  const [healthConsent, setHealthConsent] = useState(false)
  const [guardianConsent, setGuardianConsent] = useState(false)

  // Promjena obrasca poništava privolu: pristanak vrijedi za ono što je bilo na ekranu
  useEffect(() => { setConsent(false); setHealthConsent(false); setGuardianConsent(false) }, [mode])

  const applicantAge = isClub
    ? ageFromBirthDate(form.birth_date)
    : form.age.trim() && !isNaN(Number(form.age)) ? Number(form.age) : null
  const isMinor = applicantAge !== null && applicantAge < 18
  const hasHealthData = !isClub && form.injuries.trim().length > 0
  const consentOk = consent && (!hasHealthData || healthConsent) && (!isMinor || guardianConsent)

  const submit = async () => {
    if (isClub && !validateClubStep1()) return
    if (!consentOk) { setError('Za slanje prijave potrebno je potvrditi privolu.'); return }
    setSending(true)
    setError('')
    // Svaki obrazac šalje samo svoja polja — trenerski payload ostaje isti kao prije
    const payload: Record<string, string> = {}
    for (const [k, v] of Object.entries(form)) {
      const clubOnly = CLUB_ONLY_KEYS.includes(k)
      if (isClub ? clubOnly || k === 'full_name' || k === 'email' || k === 'phone_number' : !clubOnly) payload[k] = v
    }
    // Normalise comma decimals to dots before sending
    for (const k of ['squat', 'bench', 'deadlift', 'bodyweight', 'comp_total']) {
      if (payload[k]) payload[k] = payload[k].replace(',', '.')
    }
    // Zapis privole putuje uz prijavu — bez njega je ruta odbija, a u mailu
    // ostaje trag na što je točno osoba pristala i kada
    payload.consent = 'da'
    payload.consent_version = CONSENT_VERSION
    payload.consent_at = new Date().toISOString()
    if (hasHealthData) payload.consent_health = 'da'
    if (isMinor) payload.consent_guardian = 'da'
    try {
      const res = await fetch(isClub ? '/api/club-join' : '/api/survey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error()
      setSent(true)
    } catch {
      setError('Greška pri slanju. Pokušaj ponovo.')
    } finally {
      setSending(false)
    }
  }

  const totalVal = computeTotal(form.squat, form.bench, form.deadlift)
  // Klub nema SBD polja — u sidebaru se prikazuje upisani natjecateljski total
  const clubTotal = isClub && isValidLift(form.comp_total) ? Math.round(parseWeight(form.comp_total) * 2) / 2 : 0
  const totalDisplay = isClub ? clubTotal : totalVal !== null ? totalVal : 0

  // ── Dijelovi obrasca ─────────────────────────────────────────────
  const errMsg = (msg?: string) => msg ? <div className="sv-err" role="alert">{msg}</div> : null
  const cls = (name: keyof FormData) => 's-input' + (fieldErrors[name] ? ' is-err' : '')

  // Polje obrasca za klub: labela + input + greška (props mogu zamijeniti onChange)
  const clubInput = (name: keyof FormData, label: string, placeholder: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, cell = '') => (
    <div className={'s-field' + (cell ? ' ' + cell : '')}>
      <label htmlFor={`f-${name}`}>{label}</label>
      <input id={`f-${name}`} name={name} className={cls(name)} value={form[name]} onChange={e => set(name, e.target.value)} placeholder={placeholder} {...props} />
      {errMsg(fieldErrors[name])}
    </div>
  )
  const today = new Date().toISOString().split('T')[0]

  const chip = (val: string, current: string, onClick: () => void, extra = '') => (
    <button key={val} type="button" className={'sv-chip' + extra} aria-pressed={current === val} onClick={onClick}>{val}</button>
  )
  const multi = (val: string, isSelected: boolean, onClick: () => void) => (
    <button key={val} type="button" className="sv-chip" aria-pressed={isSelected} onClick={onClick}>{val}</button>
  )
  const option = (val: string, sub: string, current: string, onClick: () => void) => (
    <button key={val} type="button" className="sv-opt" aria-pressed={current === val} onClick={onClick}>
      <span><b>{val}</b><small>{sub}</small></span>
      <i aria-hidden>{current === val && <Check size={15} strokeWidth={3} />}</i>
    </button>
  )
  const stepTitle = (a: string, b: string, lead?: React.ReactNode) => (
    <div className="sv-step-head">
      <h2 className="sv-h2">{a}<br />{' '}<span>{b}</span></h2>
      {lead}
    </div>
  )

  const topBar = (
    <header className="sv-bar">
      <Link href="/" aria-label="LWL UP, početna">
        <Image src="/slike/logopng.png" alt="LWL UP" width={82} height={60} loading="eager" className="sv-logo" style={{ width: 'auto', display: 'block' }} />
      </Link>
      <Link href="/" className="sv-textbtn"><ArrowLeft size={13} /> Natrag</Link>
    </header>
  )

  // ── Uspjeh ───────────────────────────────────────────────────────
  if (sent) return (
    <div className="s-page sv sv-center">
      <StarSky className="sv-sky" meteors={false} density={0.6} />
      <div className="sv-done">
        <svg className="sv-check" viewBox="0 0 100 100" aria-hidden>
          <rect x="4" y="4" width="92" height="92" fill="none" stroke="var(--s-line-2)" strokeWidth="1.5" />
          <rect className="sv-check-box" x="4" y="4" width="92" height="92" fill="none" stroke="var(--s-accent)" strokeWidth="1.5" pathLength={100} />
          <polyline className="sv-check-tick" points="28,52 44,68 72,36" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="square" pathLength={100} />
        </svg>
        <div className="s-label sv-eyebrow"><i />{isClub ? 'Zahtjev zaprimljen' : 'Prijava zaprimljena'}</div>
        <h1 className="sv-h1">Dobrodošao<br /><span>{isClub ? 'u klub' : 'u sustav'}</span></h1>
        <p className="s-lead sv-done-p">
          {isClub ? 'Tvoj zahtjev za učlanjenje u LWL UP je zaprimljen.' : 'Tvoja prijava je uspješno zaprimljena.'}{' '}
          Javit ćemo ti se u najkraćem mogućem roku i dogovoriti sljedeće korake.
          {isClub && form.current_club.trim() && (
            <><br /><br />Ne zaboravi: prije učlanjenja moraš se ispisati iz kluba {form.current_club.trim()}.</>
          )}
        </p>
        {totalVal !== null && totalVal > 0 && (
          <div className="s-kpis sv-done-kpis">
            {[['SQUAT', form.squat], ['BENCH', form.bench], ['DEAD', form.deadlift], ['TOTAL', String(totalVal)]].map(([l, v]) => (
              <div key={l} className={'s-kpi' + (l === 'TOTAL' ? ' s-kpi--accent' : '')}><b>{v.replace('.', ',')}<small>kg</small></b><span>{l}</span></div>
            ))}
          </div>
        )}
        <Link href="/" className="s-btn">Natrag na početnu <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} /></Link>
      </div>
      {styles}
    </div>
  )

  // ── Uvod: odabir obrasca ─────────────────────────────────────────
  if (showIntro) return (
    <div className="s-page sv">
      <StarSky className="sv-sky" meteors density={0.7} startDelay={1200} />
      {topBar}
      <main className="sv-intro">
        <div className="s-label sv-eyebrow"><i />LWL UP · Prijava</div>
        <h1 className="sv-h1">Postani dio<br /><span>LWL UP tima</span></h1>
        <p className="s-lead">
          Učlani se u klub ili se prijavi za individualno trenerstvo. Ispunit ćeš kratki obrazac, a mi ćemo te kontaktirati i dogovoriti sve detalje.
        </p>

        <div className="sv-modes" role="radiogroup" aria-label="Što te zanima?">
          {([
            { key: 'club', n: '01', title: 'Učlanjenje u klub', desc: 'Postani član LWL UP-a i natječi se za klub', steps: CLUB_STEPS.length },
            { key: 'coaching', n: '02', title: 'Trenerstvo', desc: 'Individualni program uz trenera po izboru', steps: BASE_STEPS.length },
          ] as const).map(({ key, n, title, desc, steps }) => (
            <button key={key} type="button" role="radio" aria-checked={mode === key} className="sv-mode"
              // chosen_coach ide u trenerski upitnik (i u mail); klub ga ne šalje
              onClick={() => { setMode(key); if (key === 'club') setForm(p => ({ ...p, chosen_coach: '' })) }}>
              <span className="sv-mode-top"><span className="sv-mode-n">{n}</span><i aria-hidden>{mode === key && <Check size={13} strokeWidth={3} />}</i></span>
              <b>{title}</b>
              <small>{desc}</small>
              <span className="sv-mode-meta">{steps} koraka · 2–4 min</span>
            </button>
          ))}
        </div>

        {mode === 'coaching' && (
          <div className="sv-coach-pick">
            <div className="s-field-label">Odaberi trenera</div>
            <div className="sv-coaches" role="radiogroup" aria-label="Odaberi trenera">
              {COACHES.map(c => {
                const [first, ...rest] = c.name.split(' ')
                const on = form.chosen_coach === c.name
                return (
                  <button key={c.name} type="button" role="radio" aria-checked={on} className="sv-coach"
                    onClick={() => setForm(p => ({ ...p, chosen_coach: c.name }))}>
                    <span className="sv-coach-img"><Image src={c.photo} alt="" fill sizes="(max-width: 640px) 34vw, 130px" quality={75} /></span>
                    <span className="sv-coach-t"><b>{first}</b><small>{rest.join(' ')}</small></span>
                    <i aria-hidden>{on && <Check size={11} strokeWidth={3} />}</i>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <button type="button" className="s-btn sv-start" disabled={!mode || (mode === 'coaching' && !coach)}
          onClick={() => { if (mode && (mode === 'club' || coach)) { setStep(0); setFieldErrors({}); setShowIntro(false) } }}>
          {mode === 'club' ? 'Započni prijavu' : 'Započni upitnik'} <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} />
        </button>
        {!mode && <div className="sv-hint">Odaberi jednu opciju za nastavak.</div>}
        {mode === 'coaching' && !coach && <div className="sv-hint">Odaberi trenera za nastavak.</div>}
      </main>
      {styles}
    </div>
  )

  // ── Obrazac ──────────────────────────────────────────────────────
  const last = step === STEPS.length - 1
  return (
    <div className="s-page sv">
      {topBar}

      <div className="sv-layout">
        {/* LIJEVO: koraci i total */}
        <aside className="sv-side">
          <div>
            <div className="s-label sv-eyebrow"><i />{isClub ? 'Učlanjenje u klub' : 'Pristup programu'}</div>
            <h1 className="sv-side-h">Postani dio<br /><span>LWL UP tima</span></h1>
            <p className="s-body">Ispuni kratki upitnik. Javit ćemo ti se i dogovoriti sve detalje.</p>
            {!isClub && coach && (
              <div className="sv-side-coach">
                <span className="sv-coach-img"><Image src={coach.photo} alt="" fill sizes="56px" quality={75} /></span>
                <span className="sv-coach-t"><small>Tvoj trener</small><b>{coach.name}</b></span>
                <button type="button" className="sv-textbtn" onClick={() => setShowIntro(true)}>Promijeni</button>
              </div>
            )}
            <ol className="sv-steps">
              {STEPS.map((s, i) => (
                <li key={s + i} className={i < step ? 'done' : i === step ? 'on' : ''} aria-current={i === step ? 'step' : undefined}>
                  <span className="sv-steps-n">{i < step ? <Check size={12} strokeWidth={3} /> : String(i + 1).padStart(2, '0')}</span>
                  <span className="sv-steps-l">{s}{EXTRA_STEPS.includes(s) && <em>EXTRA</em>}</span>
                </li>
              ))}
            </ol>
          </div>

          {totalDisplay > 0 && (
            <div className="sv-side-total">
              <span className="s-label">Tvoj total</span>
              <b><Counter value={totalDisplay} /><small>kg</small></b>
            </div>
          )}
        </aside>

        {/* DESNO: obrazac */}
        <main className="sv-main">
          <div className="sv-progress">
            <span>{String(step + 1).padStart(2, '0')} / {String(STEPS.length).padStart(2, '0')}</span>
            <span className="sv-progress-l">{STEPS[step]}</span>
            <i><b style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></i>
          </div>

          {/* Animirani sadržaj koraka */}
          <div ref={contentRef} className={'sv-step ' + (animating ? (dir > 0 ? 'out-l' : 'out-r') : (dir > 0 ? 'in-r' : 'in-l'))}>

            {/* ── TRENERSTVO ─────────────────────────────────── */}
            {mode === 'coaching' && cur === 'OSOBNO' && (
              <div>
                {stepTitle('Upoznajmo', 'se')}
                {/* dva stupca na računalu; na mobitelu duga polja idu preko cijele širine */}
                <div className="sv-grid">
                  <div className="s-field sv-m-full">
                    <label htmlFor="f-full_name">Puno ime</label>
                    <input id="f-full_name" name="full_name" className={cls('full_name')} value={form.full_name} onChange={e => set('full_name', e.target.value)} placeholder="Ime i prezime" autoComplete="name" />
                    {errMsg(fieldErrors.full_name)}
                  </div>
                  <div className="s-field sv-m-full">
                    <label htmlFor="f-email">Email adresa</label>
                    <input id="f-email" name="email" type="email" className={cls('email')} value={form.email} onChange={e => set('email', e.target.value)} placeholder="tvoj@email.com" autoComplete="email" />
                    {errMsg(fieldErrors.email)}
                  </div>
                  <div className="s-field sv-m-full">
                    <label htmlFor="f-phone_number">Telefon</label>
                    <input id="f-phone_number" name="phone_number" type="tel" className={cls('phone_number')} value={form.phone_number}
                      onChange={e => {
                        // Allow only digits, spaces, +, -, ()
                        const v = e.target.value.replace(/[^0-9\s\+\-\(\)]/g, '')
                        set('phone_number', v)
                      }}
                      placeholder="091 234 567" autoComplete="tel" />
                    {errMsg(fieldErrors.phone_number)}
                  </div>
                  <div className="s-field sv-m-full">
                    <span className="s-field-label">Spol</span>
                    <div className="sv-chips">
                      {['Muško', 'Žensko', 'Drugo'].map(g => chip(g, form.gender, () => set('gender', g)))}
                    </div>
                    {errMsg(fieldErrors.gender)}
                  </div>
                  <div className="s-field">
                    <label htmlFor="f-age">Dob</label>
                    <input id="f-age" name="age" type="number" className={cls('age')} value={form.age}
                      onChange={e => {
                        const v = e.target.value.replace(/[^0-9]/g, '')
                        set('age', v)
                      }}
                      placeholder="24" />
                    {errMsg(fieldErrors.age)}
                  </div>
                  <div className="s-field">
                    <label htmlFor="f-bodyweight">Težina (kg)</label>
                    <input id="f-bodyweight" name="bodyweight" inputMode="decimal" className={cls('bodyweight')} value={form.bodyweight}
                      onChange={e => set('bodyweight', filterLiftInput(e.target.value))}
                      placeholder="83" />
                    {errMsg(fieldErrors.bodyweight)}
                  </div>
                </div>
              </div>
            )}

            {mode === 'coaching' && cur === 'TRENING' && (
              <div>
                {stepTitle('Tvoj', 'trening')}
                <div className="sv-fields">
                  <div className="s-field">
                    <span className="s-field-label">Iskustvo u powerliftingu</span>
                    <div className="sv-opts sv-opts--3">
                      {[
                        { val: 'Početnik', sub: 'Manje od 1 godine' },
                        { val: 'Srednji', sub: '1-3 godine treninga' },
                        { val: 'Napredni', sub: '3+ godine, možda i natjecanja' },
                      ].map(({ val, sub }) => option(val, sub, form.experience, () => set('experience', val)))}
                    </div>
                    {form.experience === 'Napredni' && (
                      <div className="sv-note">Dodat ćemo ti četiri kratka koraka s naprednijim pitanjima.</div>
                    )}
                  </div>
                  <div className="sv-grid">
                    <div className="s-field sv-m-full">
                      <span className="s-field-label">Dana tjedno</span>
                      <div className="sv-chips">
                        {['2', '3', '4', '5', '6'].map(d => chip(d, form.days_per_week, () => set('days_per_week', d), ' sv-day'))}
                      </div>
                    </div>
                    <div className="s-field sv-m-full">
                      <span className="s-field-label">Natjecao/la si se?</span>
                      <div className="sv-chips">
                        {['Da', 'Ne', 'Planiram'].map(v => chip(v, form.has_competed, () => set('has_competed', v)))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === 'coaching' && cur === 'PRs' && (
              <div>
                {stepTitle('Tvoje', 'brojke', <>
                  <p className="s-body">Unesi procijenjene 1RM maksimale ili zadnji težak set.</p>
                  <p className="sv-small">Decimale upiši zarezom, npr. 142,5</p>
                </>)}
                <div className="sv-fields">
                  <div className="sv-grid sv-grid--3">
                    {([
                      { key: 'squat', label: 'Squat' },
                      { key: 'bench', label: 'Bench Press' },
                      { key: 'deadlift', label: 'Deadlift' },
                    ] as { key: keyof FormData; label: string }[]).map(f => (
                      <div key={f.key} className="s-field sv-m-full">
                        <label htmlFor={`f-${f.key}`}>{f.label}</label>
                        <div className="sv-unit">
                          <input id={`f-${f.key}`} name={f.key} inputMode="decimal" className={cls(f.key) + ' sv-lift'}
                            value={form[f.key]} onChange={e => setLift(f.key, e.target.value)} placeholder="0" />
                          <span>KG</span>
                        </div>
                        {errMsg(fieldErrors[f.key])}
                      </div>
                    ))}

                  </div>
                  {totalVal !== null && totalVal > 0 && (
                    <div className="sv-total">
                      <span className="s-label">Total</span>
                      <b><Counter value={totalDisplay} /><small>kg</small></b>
                    </div>
                  )}
                </div>
              </div>
            )}

            {mode === 'coaching' && cur === 'NAPREDNI' && (
              <div>
                {stepTitle('Napredniji', 'profil', <p className="s-body">Imaš iskustva, pa želimo znati više da program bolje prilagodimo.</p>)}
                <div className="sv-fields">
                  <div className="s-field">
                    <span className="s-field-label">Kakav tip treninga si dosad radio/la?</span>
                    <div className="sv-opts sv-opts--2">
                      {[
                        { val: 'Powerlifting specifičan', sub: 'SBD fokus, peaking, comp prep' },
                        { val: 'Powerbuilding', sub: 'Miks snage i hipertrofije' },
                        { val: 'General strength', sub: 'Strongman, Olympic, CrossFit...' },
                        { val: 'Autodidakt', sub: 'Sam/sama sastavljao/la trening' },
                      ].map(({ val, sub }) => option(val, sub, form.training_style, () => set('training_style', val)))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === 'coaching' && cur === 'PROGRAMI' && (
              <div>
                {stepTitle('Programi i', 'treneri')}
                <div className="sv-fields">
                  <div className="s-field">
                    <label htmlFor="f-program_history">Koji programi / treneri su te oblikovali?</label>
                    <input id="f-program_history" name="program_history" className="s-input" value={form.program_history} onChange={e => set('program_history', e.target.value)} placeholder="npr. Sheiko, Juggernaut, Nučec, Sam..." />
                  </div>
                  <div className="s-field">
                    <span className="s-field-label">Jesi li imao/la trenera dosad?</span>
                    <div className="sv-chips">
                      {['Da, online', 'Da, in-person', 'Nikad', 'Trenutno imam'].map(v => chip(v, form.coaching_history, () => set('coaching_history', v)))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === 'coaching' && cur === 'NAVIKE' && (
              <div>
                {stepTitle('Tvoje', 'navike')}
                <div className="sv-fields">
                  <div className="s-field">
                    <span className="s-field-label">Koliko traje tipična sesija?</span>
                    <div className="sv-chips">
                      {['< 60 min', '60-90 min', '90-120 min', '2h+'].map(d => chip(d, form.session_duration, () => set('session_duration', d)))}
                    </div>
                  </div>
                  <div className="s-field">
                    <span className="s-field-label">Kako bi ocijenio/la svoju prehranu?</span>
                    <div className="sv-rates">
                      {['Kaotično', 'Solidno', 'Dobro', 'Trackam sve'].map((val, k) => (
                        <button key={val} type="button" className="sv-rate" aria-pressed={form.nutrition_quality === val} onClick={() => set('nutrition_quality', val)}>
                          <i aria-hidden>{Array.from({ length: 4 }, (_, j) => <b key={j} className={j <= k ? 'on' : ''} />)}</i>
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="s-field">
                    <label htmlFor="f-supplements">Koje suplemente koristiš?</label>
                    <input id="f-supplements" name="supplements" className="s-input" value={form.supplements} onChange={e => set('supplements', e.target.value)} placeholder="npr. Kreatin, protein, kofein, vitamini..." />
                  </div>
                </div>
              </div>
            )}

            {mode === 'coaching' && cur === 'OPREMA' && (
              <div>
                {stepTitle('Oprema i', 'oporavak')}
                <div className="sv-fields">
                  <div className="s-field">
                    <span className="s-field-label">Oprema koju koristiš / imaš</span>
                    <div className="sv-chips">
                      {['Belt', 'Sleeves', 'Wraps', 'Suit', 'Shirt', 'Slingshot', 'Ništa'].map(eq => {
                        const selected = form.equipment.split(',').map(s => s.trim()).filter(Boolean)
                        const isSelected = selected.includes(eq)
                        return multi(eq, isSelected, () => {
                          const current = form.equipment.split(',').map(s => s.trim()).filter(Boolean)
                          if (eq === 'Ništa') { set('equipment', isSelected ? '' : 'Ništa') }
                          else {
                            const next = isSelected ? current.filter(x => x !== eq && x !== 'Ništa') : [...current.filter(x => x !== 'Ništa'), eq]
                            set('equipment', next.join(', '))
                          }
                        })
                      })}
                    </div>
                  </div>
                  <div className="s-field">
                    <span className="s-field-label">Recovery navike</span>
                    <div className="sv-chips">
                      {['Dovoljno spavam', 'Pratim stres', 'Deload tjedni', 'Masaže / PT', 'Sauna', 'Ništa posebno'].map(r => {
                        const selected = form.recovery_habits.split(',').map(s => s.trim()).filter(Boolean)
                        const isSelected = selected.includes(r)
                        return multi(r, isSelected, () => {
                          const current = form.recovery_habits.split(',').map(s => s.trim()).filter(Boolean)
                          const next = isSelected ? current.filter(x => x !== r) : [...current, r]
                          set('recovery_habits', next.join(', '))
                        })
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === 'coaching' && cur === 'CILJEVI' && (
              <div>
                {stepTitle('Tvoji', 'ciljevi', <p className="s-body">Ovo je opcionalno, ali što više znaš nam reći, to bolje možemo prilagoditi program.</p>)}
                <div className="sv-grid">
                  {[
                    { key: 'goals', label: 'Ciljevi', ph: 'npr. Natjecanje, povećati total za 50kg, naučiti tehniku...', cell: 'sv-full' },
                    { key: 'injuries', label: 'Ozljede ili ograničenja', ph: 'npr. Bol u koljenu, ozljeda ramena...', cell: 'sv-m-full' },
                    { key: 'additional', label: 'Dodatno (opcionalno)', ph: 'Sve što misliš da je bitno...', cell: 'sv-m-full' },
                  ].map(f => (
                    <div key={f.key} className={'s-field ' + f.cell}>
                      <label htmlFor={`f-${f.key}`}>{f.label}</label>
                      <textarea id={`f-${f.key}`} name={f.key} className="s-input" value={(form as any)[f.key]}
                        onChange={e => set(f.key as keyof FormData, e.target.value)}
                        placeholder={f.ph} rows={3} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── KLUB ───────────────────────────────────────── */}
            {isClub && cur === 'OSOBNO' && (
              <div>
                {stepTitle('Upoznajmo', 'se')}
                <div className="sv-grid">
                  {clubInput('full_name', 'Ime i prezime', 'Ime i prezime', { autoComplete: 'name' }, 'sv-m-full')}
                  <div className="s-field sv-m-full">
                    <label htmlFor="f-birth_date">Datum rođenja</label>
                    {/* otvara se na godinama: do godine rođenja bez listanja mjesec po mjesec */}
                    <DateField id="f-birth_date" value={form.birth_date} onChange={v => set('birth_date', v)} max={today}
                      className={cls('birth_date')} tone="public" startView="years" defaultMonth={`${new Date().getFullYear() - 25}-01-01`} />
                    {errMsg(fieldErrors.birth_date)}
                  </div>
                  {clubInput('citizenship', 'Državljanstvo', 'npr. Hrvatsko')}
                  {clubInput('residence', 'Mjesto prebivališta', 'npr. Zagreb')}
                  {clubInput('email', 'Email adresa', 'tvoj@email.com', { type: 'email', autoComplete: 'email' }, 'sv-m-full')}
                  {clubInput('phone_number', 'Mobitel', '091 234 567', {
                    type: 'tel', autoComplete: 'tel',
                    onChange: e => set('phone_number', e.target.value.replace(/[^0-9\s\+\-\(\)]/g, '')),
                  }, 'sv-m-full')}
                </div>
              </div>
            )}

            {isClub && cur === 'KATEGORIJA' && (
              <div>
                {stepTitle('Težinska', 'kategorija')}
                <div className="sv-fields">
                  <div className="s-field">
                    <span className="s-field-label">Kategorija u kojoj nastupaš</span>
                    {WEIGHT_CLASSES.map(g => (
                      <div key={g.sex} className="sv-cat">
                        <span className="sv-cat-l">{g.label}</span>
                        <div className="sv-chips">
                          {g.cats.map(c => {
                            const v = `${g.sex} ${c} kg`
                            return <button key={v} type="button" className="sv-chip" aria-pressed={form.category === v} onClick={() => set('category', v)}>{c}</button>
                          })}
                        </div>
                      </div>
                    ))}
                    {errMsg(fieldErrors.category)}
                  </div>
                  <div>
                    {clubInput('current_club', 'Trenutni klub (ako postoji)', 'Ostavi prazno ako nisi član kluba')}
                    {form.current_club.trim() && (
                      <div className="sv-note sv-note--warn">Članstvo u LWL UP-u moguće je tek nakon ispisa iz trenutnog kluba.</div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {isClub && cur === 'NATJECANJA' && (
              <div>
                {stepTitle('Natjecateljski', 'profil')}
                <div className="sv-fields">
                  <div>
                    <div className="sv-two">
                      {clubInput('competitions', 'Broj natjecanja', '0', {
                        inputMode: 'numeric',
                        onChange: e => set('competitions', e.target.value.replace(/[^0-9]/g, '').slice(0, 3)),
                      })}
                      {clubInput('comp_total', 'Total (kg)', 'npr. 542,5', {
                        inputMode: 'decimal',
                        onChange: e => setLift('comp_total', e.target.value),
                      })}
                    </div>
                    <p className="sv-small sv-after">
                      Najbolji natjecateljski total. Ako se još nisi natjecao/la, upiši 0 natjecanja i ostavi total prazan.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ── PRIVOLA (zadnji korak oba obrasca) ─────────── */}
            {cur === 'PRIVOLA' && (
              <div>
                {stepTitle('Još samo', 'privola')}
                <div className="sv-consent">
                  <ConsentCheck id="consent-general" checked={consent} onChange={setConsent}>
                    {CONSENT.general}
                  </ConsentCheck>

                  {hasHealthData && (
                    <ConsentCheck id="consent-health" checked={healthConsent} onChange={setHealthConsent}>
                      {CONSENT.health}
                    </ConsentCheck>
                  )}

                  {isMinor && (
                    <ConsentCheck id="consent-guardian" checked={guardianConsent} onChange={setGuardianConsent}>
                      {CONSENT.guardian}
                    </ConsentCheck>
                  )}

                  <div className="sv-consent-foot">
                    <Link href="/pravila" target="_blank" rel="noopener noreferrer" className="sv-textbtn sv-ul">Pravila privatnosti i korištenja</Link>
                    {hasHealthData && <span className="sv-small">Polje o ozljedama možeš i isprazniti, prijava se šalje i bez njega.</span>}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── NAVIGACIJA ──────────────────────────────────── */}
          <div className="sv-nav">
            {/* Na prvom koraku NATRAG vodi na odabir (klub / trenerstvo) */}
            <button type="button" className="s-btn s-btn--ghost sv-back" onClick={() => step === 0 ? setShowIntro(true) : navigate(step - 1)}>
              <ArrowLeft size={15} strokeWidth={2.4} /> Natrag
            </button>

            {!last ? (
              <button type="button" className="s-btn sv-next" disabled={!canNext()} onClick={() => canNext() && navigate(step + 1)}>
                Dalje <ArrowRight className="s-arrow" size={16} strokeWidth={2.4} />
              </button>
            ) : (
              <button type="button" className="s-btn sv-next" onClick={submit} disabled={sending || !consentOk}
                title={!consentOk ? 'Potvrdi privolu da bi prijava mogla otići' : undefined}>
                {sending ? <><span className="sv-spin" aria-hidden /> Šalje se...</> : <><Send size={14} /> Pošalji prijavu</>}
              </button>
            )}
          </div>

          {error && <div className="sv-msg" role="alert">{error}</div>}
        </main>
      </div>
      {styles}
    </div>
  )
}

const styles = (
  <style>{`
    .sv { min-height: 100svh; }
    .sv *, .sv *::before, .sv *::after { box-sizing: border-box; }
    .sv-sky { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0;
      -webkit-mask-image: radial-gradient(ellipse 90% 70% at 70% 30%, #000 30%, transparent 80%); mask-image: radial-gradient(ellipse 90% 70% at 70% 30%, #000 30%, transparent 80%); }
    .sv-bar { position: fixed; top: 0; left: 0; right: 0; z-index: 50; height: var(--s-nav); display: flex; align-items: center; justify-content: space-between; padding: 0 var(--s-pad-x); background: rgba(10,10,10,0.82); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border-bottom: 1px solid var(--s-line); }
    .sv-logo { height: 64px; }
    @media (max-width: 768px) { .sv-logo { height: 50px; } }
    .s-page .sv-textbtn { display: inline-flex; align-items: center; gap: 8px; background: none; border: none; padding: 6px 0; font: inherit; font-size: 0.64rem; font-weight: 800; letter-spacing: 0.22em; text-transform: uppercase; color: var(--s-mute); text-decoration: none; cursor: pointer; transition: color 0.2s; }
    .s-page .sv-textbtn:hover { color: #fff; }
    .sv-ul { border-bottom: 1px solid var(--s-line-3) !important; padding-bottom: 3px !important; }

    .sv-eyebrow { display: flex; align-items: center; gap: 12px; color: var(--s-dim); }
    .sv-eyebrow i { width: 22px; height: 2px; background: var(--s-accent); }
    .sv-h1 { font-family: var(--fd); font-weight: 700; text-transform: uppercase; font-size: clamp(3rem, min(8vw, 11vh), 6rem); line-height: 1; letter-spacing: -0.01em; margin: 18px 0 22px; }
    .sv-h1 span, .sv-side-h span, .sv-h2 span { color: transparent; -webkit-text-stroke: 1.5px rgba(255,255,255,0.55); }

    /* uvod */
    .sv-intro { position: relative; z-index: 1; max-width: 760px; margin: 0 auto; min-height: 100svh; display: flex; flex-direction: column; justify-content: center; padding: calc(var(--s-nav) + clamp(28px, 6vh, 64px)) var(--s-pad-x) clamp(40px, 7vh, 72px); animation: svUp 0.7s var(--s-ease) both; }
    .sv-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: clamp(28px, 5vh, 44px) 0 16px; }
    .s-page .sv-mode { position: relative; display: flex; flex-direction: column; gap: 8px; text-align: left; padding: 22px; background: var(--s-card); border: 1px solid var(--s-line-2); box-shadow: var(--s-card-shadow); color: inherit; font: inherit; cursor: pointer; transition: border-color 0.25s, transform 0.35s var(--s-ease), background 0.25s; }
    .s-page .sv-mode:hover { border-color: var(--s-line-3); transform: translateY(-2px); }
    .s-page .sv-mode[aria-checked="true"] { border-color: var(--s-accent); background: linear-gradient(180deg, rgba(155,92,255,0.12), rgba(155,92,255,0.02) 70%), var(--s-card); }
    .sv-mode[aria-checked="true"]::after { content: ''; position: absolute; left: -1px; right: -1px; top: -1px; height: 3px; background: var(--s-accent); }
    .sv-mode-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .sv-mode-n { font-family: var(--fd); font-weight: 700; font-size: 0.95rem; letter-spacing: 0.1em; color: var(--s-mute); }
    .sv-mode[aria-checked="true"] .sv-mode-n { color: var(--s-accent); }
    .sv-mode-top i { width: 22px; height: 22px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--s-line-2); color: #fff; }
    .sv-mode[aria-checked="true"] .sv-mode-top i { background: var(--s-accent); border-color: var(--s-accent); }
    .sv-mode b { font-family: var(--fd); font-weight: 700; font-size: clamp(1.35rem, 2.2vw, 1.7rem); text-transform: uppercase; line-height: 1; color: #fff; }
    .sv-mode small { font-size: 0.86rem; line-height: 1.55; color: var(--s-dim); }
    .sv-mode-meta { margin-top: auto; padding-top: 14px; font-size: 0.56rem; font-weight: 800; letter-spacing: 0.22em; text-transform: uppercase; color: var(--s-mute); }
    .sv-start { width: 100%; }
    .s-page .s-btn:disabled { background: rgba(255,255,255,0.06); border-color: var(--s-line); color: var(--s-faint); cursor: not-allowed; }
    .s-page .s-btn:disabled::before { display: none; }
    .sv-hint { margin-top: 12px; text-align: center; font-size: 0.78rem; color: var(--s-mute); }

    /* odabir trenera (uvod) i odabrani trener (bočna traka) */
    .sv-coach-pick { margin: 6px 0 18px; animation: svUp 0.4s var(--s-ease) both; }
    .sv-coach-pick .s-field-label { margin-bottom: 10px; }
    .sv-coaches { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; }
    .s-page .sv-coaches .sv-coach { flex-direction: column; align-items: stretch; gap: 10px; padding: 6px 6px 12px; }
    .sv-coaches .sv-coach-img { width: 100%; height: auto; aspect-ratio: 1 / 1; }
    .sv-coaches .sv-coach-t { padding: 0 4px; }
    .sv-coaches .sv-coach-t small { white-space: normal; overflow-wrap: anywhere; }
    .sv-coaches .sv-coach i { top: 12px; right: 12px; transform: none; background: rgba(10,10,10,0.7); }
    .s-page .sv-coach { position: relative; display: flex; align-items: center; gap: 12px; padding: 8px 34px 8px 8px; text-align: left; background: var(--s-card); border: 1px solid var(--s-line-2); color: inherit; font: inherit; cursor: pointer; transition: border-color 0.2s, background 0.2s; min-width: 0; }
    .s-page .sv-coach:hover { border-color: #fff; }
    .s-page .sv-coach[aria-checked="true"] { border-color: var(--s-accent); background: linear-gradient(90deg, rgba(155,92,255,0.14), rgba(155,92,255,0.02)), var(--s-card); }
    .sv-coach i { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--s-line-2); color: #fff; }
    .sv-coach[aria-checked="true"] i { background: var(--s-accent); border-color: var(--s-accent); }
    .sv-coach-img { position: relative; flex-shrink: 0; width: 44px; height: 44px; overflow: hidden; background: #111; }
    .sv-coach-img img { object-fit: cover; filter: grayscale(0.3); }
    .sv-coach-t { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    .sv-coach-t b { font-family: var(--fd); font-weight: 700; font-size: 1.05rem; text-transform: uppercase; line-height: 1.05; color: #fff; }
    .sv-coach-t small { font-size: 0.74rem; color: var(--s-mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sv-side-coach { display: flex; align-items: center; gap: 12px; margin-top: 22px; padding: 10px; border: 1px solid var(--s-line-2); background: var(--s-card); }
    .sv-side-coach .sv-coach-t { flex: 1; }
    .sv-side-coach .sv-coach-t small { font-size: 0.54rem; font-weight: 800; letter-spacing: 0.22em; text-transform: uppercase; order: -1; }
    .sv-side-coach .sv-coach-t b { font-size: 1.1rem; }

    /* obrazac */
    .sv-layout { display: grid; grid-template-columns: clamp(260px, 28vw, 380px) minmax(0, 1fr); min-height: 100svh; }
    .sv-side { position: sticky; top: 0; align-self: start; height: 100vh; display: flex; flex-direction: column; justify-content: space-between; gap: clamp(14px, 3vh, 32px); padding: calc(var(--s-nav) + clamp(16px, 4vh, 56px)) clamp(24px, 3vw, 44px) clamp(16px, 4vh, 48px); border-right: 1px solid var(--s-line); background: radial-gradient(ellipse 120% 50% at 0% 100%, rgba(155,92,255,0.1), transparent 70%), #0c0c0c; overflow: hidden; }
    .sv-side-h { font-family: var(--fd); font-weight: 700; text-transform: uppercase; font-size: clamp(1.7rem, min(3.2vw, 5.4vh), 2.9rem); line-height: 1.02; margin: clamp(10px, 2vh, 16px) 0; }
    .sv-steps { --li-pad: clamp(4px, 1.1vh, 10px); --n: clamp(26px, 4.2vh, 31px); list-style: none; margin: clamp(14px, 3.6vh, 44px) 0 0; padding: 0; display: flex; flex-direction: column; }
    .sv-steps li { position: relative; display: flex; align-items: center; gap: 14px; padding: var(--li-pad) 0; color: var(--s-faint); transition: color 0.3s; }
    .sv-steps li + li::before { content: ''; position: absolute; left: calc(var(--n) / 2 - 1px); top: calc(-1 * var(--li-pad)); height: calc(2 * var(--li-pad)); width: 1px; background: var(--s-line); }
    .sv-steps li.done + li::before { background: var(--s-accent); }
    .sv-steps-n { width: var(--n); height: var(--n); flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--s-line-2); font-family: var(--fd); font-size: 0.82rem; font-weight: 700; letter-spacing: 0.04em; background: #0c0c0c; transition: all 0.3s; }
    .sv-steps li.on { color: #fff; }
    .sv-steps li.on .sv-steps-n { border-color: #fff; color: #fff; }
    .sv-steps li.done { color: var(--s-dim); }
    .sv-steps li.done .sv-steps-n { background: var(--s-accent); border-color: var(--s-accent); color: #fff; }
    .sv-steps-l { font-size: 0.66rem; font-weight: 800; letter-spacing: 0.22em; text-transform: uppercase; }
    .sv-steps-l em { font-style: normal; margin-left: 8px; padding: 2px 6px; font-size: 0.5rem; letter-spacing: 0.16em; color: var(--s-accent); border: 1px solid rgba(155,92,255,0.4); }
    .sv-side-total { border-top: 1px solid var(--s-line); padding-top: clamp(12px, 2.4vh, 20px); animation: svUp 0.4s var(--s-ease) both; }
    .sv-side-total b, .sv-total b { display: block; font-family: var(--fd); font-weight: 700; font-size: clamp(2.2rem, min(4vw, 6vh), 3.6rem); line-height: 1; margin-top: 8px; font-variant-numeric: tabular-nums; color: var(--s-accent); }
    .sv-side-total small, .sv-total small, .sv-done-kpis small { font-size: 0.35em; margin-left: 6px; color: var(--s-mute); font-family: var(--fm); }

    .sv-main { --gap: clamp(12px, 2.4vh, 24px); padding: calc(var(--s-nav) + clamp(16px, 4.5vh, 56px)) clamp(20px, 6vw, 96px) clamp(16px, 4vh, 56px); min-width: 0; }
    .sv-main > * { max-width: 600px; }
    .sv-progress { display: grid; grid-template-columns: auto auto minmax(0, 1fr); align-items: center; gap: 14px; margin-bottom: clamp(14px, 3.4vh, 40px); font-size: 0.62rem; font-weight: 800; letter-spacing: 0.24em; color: var(--s-dim); }
    .sv-progress-l { color: var(--s-mute); }
    .sv-progress i { height: 2px; background: var(--s-line); position: relative; overflow: hidden; }
    .sv-progress i b { position: absolute; inset: 0 auto 0 0; background: var(--s-accent); transition: width 0.6s var(--s-ease); }

    .sv-step.in-r { animation: svInR 0.45s var(--s-ease) both; }
    .sv-step.in-l { animation: svInL 0.45s var(--s-ease) both; }
    .sv-step.out-l { animation: svOutL 0.32s cubic-bezier(0.4,0,1,1) forwards; }
    .sv-step.out-r { animation: svOutR 0.32s cubic-bezier(0.4,0,1,1) forwards; }
    .sv-step-head { margin-bottom: clamp(14px, 3vh, 36px); display: flex; flex-direction: column; gap: clamp(4px, 1vh, 10px); }
    .sv-h2 { font-family: var(--fd); font-weight: 700; text-transform: uppercase; font-size: clamp(2rem, min(5.4vw, 6.6vh), 4.2rem); line-height: 1; letter-spacing: -0.01em; margin: 0 0 6px; }
    .sv-small { font-size: 0.78rem; color: var(--s-mute); margin: 0; line-height: 1.6; }
    .sv-after { margin-top: 10px; }
    .sv-fields { display: flex; flex-direction: column; gap: var(--gap); }
    /* mreža polja: dva (ili tri) stupca; na mobitelu .sv-m-full ide preko cijele širine, a kratka polja ostaju u paru */
    .sv-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--gap) 16px; align-items: start; }
    .sv-grid--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .sv-full { grid-column: 1 / -1; }
    .sv .s-input { height: clamp(44px, 6.6vh, 52px); }
    .sv textarea.s-input { height: clamp(72px, 12vh, 120px); min-height: 0; }
    .sv-two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
    .sv input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; }
    .sv input[type=date] { color-scheme: dark; }
    .sv .s-input.is-err { border-color: rgba(239,53,53,0.7); }
    .sv-err { font-size: 0.76rem; color: #ff8a8a; }

    .sv-chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .s-page .sv-chip { min-height: clamp(40px, 6vh, 46px); padding: 0 18px; background: var(--s-card); color: var(--s-dim); border: 1px solid var(--s-line-2); font: inherit; font-size: 0.86rem; font-weight: 600; cursor: pointer; transition: border-color 0.2s, color 0.2s, background 0.2s; }
    .s-page .sv-chip:hover { border-color: var(--s-line-3); color: #fff; }
    .s-page .sv-chip[aria-pressed="true"] { background: #fff; border-color: #fff; color: #000; }
    .s-page .sv-chip[aria-pressed="true"]:hover { background: var(--s-accent); border-color: var(--s-accent); color: #fff; }
    .s-page .sv-day { width: 50px; padding: 0; font-family: var(--fd); font-size: 1.2rem; font-weight: 700; }
    .sv-opts { display: flex; flex-direction: column; gap: 8px; }
    .sv-opts--2, .sv-opts--3 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .sv-opts--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .s-page .sv-opt { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: clamp(10px, 1.8vh, 15px) clamp(12px, 1.4vw, 18px); text-align: left; background: var(--s-card); border: 1px solid var(--s-line-2); color: inherit; font: inherit; cursor: pointer; transition: border-color 0.2s, background 0.2s; }
    .s-page .sv-opt:hover { border-color: var(--s-line-3); }
    .s-page .sv-opt[aria-pressed="true"] { border-color: var(--s-accent); background: linear-gradient(90deg, rgba(155,92,255,0.12), transparent 70%), var(--s-card); }
    .sv-opt span { display: flex; flex-direction: column; gap: 3px; }
    .sv-opt b { font-size: 0.95rem; font-weight: 700; color: #fff; }
    .sv-opt small { font-size: 0.78rem; color: var(--s-mute); }
    .sv-opt i { width: 24px; height: 24px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--s-line-2); color: #fff; }
    .sv-opt[aria-pressed="true"] i { background: var(--s-accent); border-color: var(--s-accent); }
    .sv-note { margin-top: 10px; padding: 12px 14px; border-left: 2px solid var(--s-accent); background: rgba(155,92,255,0.07); font-size: 0.82rem; color: var(--s-dim); animation: svUp 0.3s ease both; }
    .sv-note--warn { border-left-color: #f5c542; background: rgba(245,197,66,0.07); color: #f3dc9a; }
    .sv-rates { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
    .s-page .sv-rate { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding: 12px; background: var(--s-card); border: 1px solid var(--s-line-2); color: var(--s-dim); font: inherit; font-size: 0.8rem; font-weight: 700; text-align: left; cursor: pointer; transition: border-color 0.2s, color 0.2s; }
    .s-page .sv-rate:hover { border-color: var(--s-line-3); color: #fff; }
    .s-page .sv-rate[aria-pressed="true"] { border-color: #fff; color: #fff; }
    .sv-rate i { display: flex; gap: 3px; }
    .sv-rate i b { width: 12px; height: 4px; background: var(--s-line-2); }
    .sv-rate[aria-pressed="true"] i b.on { background: var(--s-accent); }
    .sv-cat { display: flex; flex-direction: column; gap: 8px; margin-top: 6px; }
    .sv-cat-l { font-size: 0.56rem; font-weight: 800; letter-spacing: 0.24em; color: var(--s-faint); }

    .sv-unit { position: relative; }
    .sv-unit .sv-lift { height: clamp(52px, 8.4vh, 64px); padding-right: 56px; font-family: var(--fd); font-size: 1.7rem; font-weight: 600; font-variant-numeric: tabular-nums; }
    .sv-unit span { position: absolute; right: 18px; top: 50%; transform: translateY(-50%); font-size: 0.62rem; font-weight: 800; letter-spacing: 0.2em; color: var(--s-mute); pointer-events: none; }
    .sv-total { display: flex; justify-content: space-between; align-items: center; padding: clamp(10px, 2vh, 18px) 22px; background: var(--s-card); border: 1px solid var(--s-line-2); border-top: 2px solid var(--s-accent); animation: svUp 0.3s ease both; }
    .sv-total b { margin: 0; font-size: clamp(1.8rem, 4.4vh, 2.4rem); }

    .sv-consent { margin-top: 0; padding: clamp(14px, 2.6vh, 20px) 22px; border: 1px solid var(--s-line-2); background: var(--s-card); display: flex; flex-direction: column; gap: 16px; }
    .sv-consent label { display: flex; align-items: flex-start; gap: 12px; cursor: pointer; font-size: 0.84rem; line-height: 1.6; color: var(--s-dim); }
    .sv-consent input[type=checkbox] { width: 18px; height: 18px; flex-shrink: 0; margin-top: 3px; accent-color: var(--s-accent); cursor: pointer; }
    .sv-consent-foot { display: flex; flex-wrap: wrap; gap: 8px 18px; align-items: baseline; padding-top: 14px; border-top: 1px solid var(--s-line); }

    .sv-nav { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: clamp(18px, 4vh, 48px); }
    .sv-next { min-width: 200px; }
    .sv-spin { width: 14px; height: 14px; border: 2px solid rgba(0,0,0,0.2); border-top-color: #000; border-radius: 50%; animation: svSpin 0.7s linear infinite; }
    .sv-msg { margin-top: 16px; padding: 13px 16px; border: 1px solid rgba(239,53,53,0.35); background: rgba(239,53,53,0.07); color: #ff8a8a; font-size: 0.86rem; }

    /* uspjeh */
    .sv-center { display: flex; align-items: center; justify-content: center; }
    .sv-done { position: relative; z-index: 1; max-width: 640px; padding: 48px var(--s-pad-x); text-align: center; display: flex; flex-direction: column; align-items: center; animation: svUp 0.8s var(--s-ease) both; }
    .sv-done .sv-eyebrow { justify-content: center; }
    .sv-done-p { margin: 0 auto 36px; }
    .sv-check { width: 92px; height: 92px; margin-bottom: 36px; }
    .sv-check-box { stroke-dasharray: 100; animation: svDraw 1s var(--s-ease) both; }
    .sv-check-tick { stroke-dasharray: 100; animation: svDraw 0.5s 0.6s var(--s-ease) both; }
    .sv-done-kpis { width: 100%; grid-template-columns: repeat(4, minmax(0, 1fr)); margin-bottom: 36px; text-align: left; }
    .sv-done-kpis .s-kpi b { font-size: clamp(1.6rem, 3vw, 2.1rem); }

    @keyframes svUp   { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
    @keyframes svInR  { from { opacity: 0; transform: translateX(44px); } to { opacity: 1; transform: none; } }
    @keyframes svInL  { from { opacity: 0; transform: translateX(-44px); } to { opacity: 1; transform: none; } }
    @keyframes svOutL { to { opacity: 0; transform: translateX(-36px); } }
    @keyframes svOutR { to { opacity: 0; transform: translateX(36px); } }
    @keyframes svDraw { from { stroke-dashoffset: 100; } to { stroke-dashoffset: 0; } }
    @keyframes svSpin { to { transform: rotate(360deg); } }

    /* nizak ekran: naslov koraka u jednom redu, bočna traka bez uvodnog teksta (a ispod 720 px i bez naslova) */
    @media (max-height: 800px), (max-width: 860px) { .sv-h2 br { display: none; } }
    @media (min-width: 861px) and (max-height: 780px) { .sv-side .s-body { display: none; } }
    @media (min-width: 861px) and (max-height: 720px) { .sv-side-h { display: none; } .sv-steps { --n: 24px; --li-pad: 3px; } }
    .sv-nav .s-btn { min-height: clamp(46px, 7vh, 54px); }
    @media (max-width: 860px) {
      .sv-layout { grid-template-columns: minmax(0, 1fr); }
      .sv-side { position: relative; height: auto; padding: calc(var(--s-nav) + clamp(12px, 2.4vh, 24px)) 20px 0; border-right: none; background: none; gap: 0; }
      .sv-side .sv-eyebrow, .sv-side-h, .sv-side .s-body, .sv-side-total { display: none; }
      .sv-side-coach { margin: 0 0 10px; padding: 6px 10px 6px 6px; gap: 10px; }
      .sv-side-coach .sv-coach-img { width: 32px; height: 32px; }
      .sv-side-coach .sv-coach-t b { font-size: 0.95rem; }
      .sv-main { --gap: clamp(10px, 1.8vh, 16px); }
      .sv textarea.s-input { height: clamp(64px, 10vh, 96px); }
      .sv-consent label { font-size: 0.8rem; line-height: 1.5; }
      .sv-steps { flex-direction: row; margin: 0; gap: 6px; }
      .sv-steps li { flex: 1; flex-direction: column; align-items: flex-start; gap: 8px; padding: 0; }
      .sv-steps li + li::before { display: none; }
      .sv-steps-n { width: 100%; height: 4px; border: none; background: var(--s-line-2); font-size: 0; }
      .sv-steps-n svg { display: none; }
      .sv-steps li.on .sv-steps-n { background: #fff; }
      .sv-steps li.done .sv-steps-n { background: var(--s-accent); }
      .sv-steps-l { font-size: 0.5rem; letter-spacing: 0.14em; white-space: nowrap; }
      .sv-steps-l em { display: none; }
      /* do 8 koraka u redu: ime se piše samo za trenutni korak */
      .sv-steps li:not(.on) .sv-steps-l { visibility: hidden; }
      .sv-main { padding-top: clamp(14px, 2.8vh, 28px); }
      .sv-progress { display: none; }
      .sv-done-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    /* mali mobitel: kartica trenera ustupa mjesto obrascu (trener se vidi i bira na uvodu) */
    @media (max-width: 860px) and (max-height: 700px) { .sv-side-coach { display: none; } }
    @media (max-width: 560px) {
      .sv-modes { grid-template-columns: minmax(0, 1fr); }
      .sv-coaches { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .sv-grid, .sv-grid--3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .sv-m-full { grid-column: 1 / -1; }
      .sv-opts--2, .sv-opts--3 { grid-template-columns: minmax(0, 1fr); }
      .sv-rates { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .sv-nav { position: sticky; bottom: 0; margin-left: -20px; margin-right: -20px; padding: 8px 20px calc(8px + env(safe-area-inset-bottom)); background: rgba(10,10,10,0.92); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-top: 1px solid var(--s-line); }
      .sv-back { padding: 0 18px; }
      .sv-next { flex: 1; min-width: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .sv-intro, .sv-step, .sv-done, .sv-side-total, .sv-total, .sv-note { animation: none !important; }
      .sv-check-box, .sv-check-tick { animation: none; stroke-dashoffset: 0; }
    }
  `}</style>
)
