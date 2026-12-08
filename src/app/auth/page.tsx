'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AuthShell, PasswordInput, SubmitButton, ArrowLeft } from './AuthShell'
import { Num } from '@/components/ui/num'
import { COACHES } from '@/lib/coaching'

const supabase = createClient()

export default function AuthPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [mode, setMode] = useState<'login' | 'forgot'>('login')
  const [resetSent, setResetSent] = useState(false)

  // Brojke kluba za lijevu stranu: iste javne podatke čita stranica Tim
  const [club, setClub] = useState<{ athletes: number; topGl: number } | null>(null)
  useEffect(() => {
    supabase.from('lwlup_members').select('glp').eq('is_active', true).then(({ data }) => {
      if (!data?.length) return
      setClub({ athletes: data.length, topGl: Math.max(...data.map(r => Number(r.glp) || 0)) })
    })
  }, [])

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setError('')
    if (!email || !password) { setError('Popuni sve obavezne podatke.'); return }
    if (password.length < 6) { setError('Lozinka mora imati najmanje 6 znakova.'); return }

    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      router.refresh()
      router.push('/training')
    } catch (e: any) {
      const msg = e?.message ?? 'Greška. Pokušaj ponovo.'
      if (msg.includes('Invalid login')) setError('Pogrešan email ili lozinka.')
      else setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleForgot = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setError('')
    if (!email) { setError('Unesi svoju email adresu.'); return }
    setLoading(true)
    try {
      const redirectTo = `${window.location.origin}/auth/reset`
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
      if (error) throw error
      setResetSent(true)
    } catch (e: any) {
      setError(e?.message ?? 'Greška. Pokušaj ponovo.')
    } finally {
      setLoading(false)
    }
  }

  const toForgot = () => { setMode('forgot'); setError(''); setResetSent(false) }
  const toLogin = () => { setMode('login'); setError(''); setResetSent(false) }

  return (
    <AuthShell
      eyebrow={mode === 'login' ? 'Dobrodošao nazad' : 'Promjena lozinke'}
      title={mode === 'login' ? 'Prijava' : 'Nova'}
      dim={mode === 'login' ? 'u sustav' : 'lozinka'}
      desc={mode === 'login'
        ? 'Prijavi se da pristupiš svom programu treninga, pratiš napredak i upravljaš treninzima.'
        : 'Unesi svoju email adresu i poslat ćemo ti link za postavljanje nove lozinke.'}
      aside={
        <dl className="au-stats">
          <div><dt>Sportaša</dt><dd>{club ? <Num value={club.athletes} /> : '—'}</dd></div>
          <div><dt>Trenera</dt><dd><Num value={COACHES.length} /></dd></div>
          <div className="au-stats-acc"><dt>Najbolji GL</dt><dd>{club ? <Num value={club.topGl} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} /> : '—'}</dd></div>
        </dl>
      }
    >
      {mode === 'login' ? (
        <form className="au-form" onSubmit={handleSubmit} noValidate>
          <div className="s-field">
            <label htmlFor="email">Email adresa</label>
            <input id="email" name="email" type="email" className="s-input" value={email}
              onChange={e => setEmail(e.target.value)} placeholder="tvoj@email.com" autoComplete="email" />
          </div>
          <div className="s-field">
            <div className="au-row">
              <label htmlFor="password" className="s-field-label">Lozinka</label>
              <button type="button" className="au-textbtn" onClick={toForgot}>Zaboravio si lozinku?</button>
            </div>
            <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
          </div>
          {error && <div className="au-msg au-msg--err" role="alert">{error}</div>}
          <SubmitButton loading={loading} label="Prijavi se" loadingLabel="Prijava..." />
        </form>
      ) : resetSent ? (
        <div className="au-form">
          <div className="au-msg au-msg--ok" role="status">
            Email s uputama za promjenu lozinke poslan je na <strong>{email}</strong>. Provjeri inbox i klikni link.
          </div>
        </div>
      ) : (
        <form className="au-form" onSubmit={handleForgot} noValidate>
          <div className="s-field">
            <label htmlFor="email">Email adresa</label>
            <input id="email" name="email" type="email" className="s-input" value={email}
              onChange={e => setEmail(e.target.value)} placeholder="tvoj@email.com" autoComplete="email" />
          </div>
          {error && <div className="au-msg au-msg--err" role="alert">{error}</div>}
          <SubmitButton loading={loading} label="Pošalji link" loadingLabel="Slanje..." />
        </form>
      )}

      <div className="au-foot">
        {mode === 'login'
          ? <Link href="/" className="au-textbtn"><ArrowLeft size={13} /> Natrag na početnu</Link>
          : <button type="button" className="au-textbtn" onClick={toLogin}><ArrowLeft size={13} /> Natrag na prijavu</button>}
        <span className="au-signup">Nemaš račun? <Link href="/survey">Ispuni upitnik <span aria-hidden>→</span></Link></span>
      </div>
    </AuthShell>
  )
}
