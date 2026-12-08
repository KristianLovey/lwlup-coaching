'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckCircle2 } from 'lucide-react'
import { AuthShell, PasswordInput, SubmitButton, ArrowLeft } from '../AuthShell'

const supabase = createClient()

export default function ResetPasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    // Supabase sets the session from URL hash automatically on page load
    supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setReady(true)
      }
    })
    // Also check if already has a session (in case event fires before listener)
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true)
    })
  }, [])

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setError('')
    if (!password || !confirm) { setError('Popuni oba polja.'); return }
    if (password.length < 6) { setError('Lozinka mora imati najmanje 6 znakova.'); return }
    if (password !== confirm) { setError('Lozinke se ne podudaraju.'); return }

    setLoading(true)
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      setDone(true)
      setTimeout(() => router.push('/training'), 2500)
    } catch (e: any) {
      setError(e?.message ?? 'Greška. Pokušaj ponovo.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell eyebrow="Promjena lozinke" title="Nova" dim="lozinka"
      desc={done ? undefined : 'Upiši novu lozinku (najmanje 6 znakova) i potvrdi je.'}>
      {done ? (
        <div className="au-form">
          <div className="au-msg au-msg--ok au-done" role="status">
            <CheckCircle2 size={22} />
            <div><strong>Lozinka je promijenjena.</strong><br />Preusmjeravamo te na trening...</div>
          </div>
        </div>
      ) : !ready ? (
        <div className="au-form">
          <div className="s-skel au-wait" aria-hidden />
          <p className="s-body">Učitavanje... Ako se stranica ne učita, ponovo klikni link iz emaila.</p>
        </div>
      ) : (
        <form className="au-form" onSubmit={handleSubmit} noValidate>
          <div className="s-field">
            <label htmlFor="password">Nova lozinka</label>
            <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" />
          </div>
          <div className="s-field">
            <label htmlFor="confirm">Potvrdi lozinku</label>
            <PasswordInput id="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />
          </div>
          {error && <div className="au-msg au-msg--err" role="alert">{error}</div>}
          <SubmitButton loading={loading} label="Spremi novu lozinku" loadingLabel="Spremanje..." />
        </form>
      )}

      <div className="au-foot">
        <Link href="/auth" className="au-textbtn"><ArrowLeft size={13} /> Natrag na prijavu</Link>
      </div>

      <style>{`
        .au-done { display: flex; gap: 14px; align-items: flex-start; }
        .au-done svg { flex-shrink: 0; color: var(--s-accent); margin-top: 2px; }
        .au-wait { height: 52px; }
      `}</style>
    </AuthShell>
  )
}
