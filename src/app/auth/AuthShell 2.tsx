'use client'
import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react'
import LogoMark from '@/app/components/home/LogoMark'
import StarSky from '@/app/components/site/StarSky'
import '@/app/site.css'

/**
 * Okvir za prijavu i promjenu lozinke, u stilu javnih stranica:
 * lijevo znak kluba na noćnom nebu, desno obrazac. Na mobitelu samo obrazac
 * s malim znakom gore. Jedini "showpiece" je iscrtavanje znaka.
 */
export function AuthShell({ eyebrow, title, dim, desc, aside, children }: {
  eyebrow: string; title: string; dim?: string; desc?: string; aside?: ReactNode; children: ReactNode
}) {
  return (
    <div className="s-page au">
      <aside className="au-brand" aria-hidden={!aside}>
        <StarSky className="au-sky" meteors density={0.7} startDelay={2600} />
        <div className="au-mark"><LogoMark glow /></div>
        {aside && <div className="au-aside">{aside}</div>}
      </aside>

      <main className="au-main">
        <div className="au-card">
          <Link href="/" className="au-mini" aria-label="LWL UP, početna"><LogoMark static /></Link>
          <div className="s-label au-eyebrow"><i />{eyebrow}</div>
          <h1 className="au-title">{title}{dim && <><br /><span>{dim}</span></>}</h1>
          {desc && <p className="s-body au-desc">{desc}</p>}
          {children}
        </div>
      </main>

      <style>{`
        .au { display: grid; grid-template-columns: minmax(340px, 0.9fr) minmax(0, 1.1fr); min-height: 100svh; }
        .au-brand { position: relative; overflow: hidden; border-right: 1px solid var(--s-line); background:
          radial-gradient(ellipse 70% 55% at 50% 52%, rgba(155,92,255,0.16), transparent 70%), #070707; display: flex; flex-direction: column; justify-content: center; gap: clamp(40px, 8vh, 96px); padding: clamp(28px, 4vw, 56px); }
        .au-sky { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none;
          -webkit-mask-image: linear-gradient(180deg, #000 55%, transparent); mask-image: linear-gradient(180deg, #000 55%, transparent); }
        .au-mark { position: relative; width: min(72%, 380px); align-self: center; }
        .au-aside { position: relative; }

        .au-main { display: flex; align-items: center; justify-content: center; padding: clamp(32px, 6vw, 80px) clamp(20px, 5vw, 72px); }
        .au-card { width: 100%; max-width: 440px; animation: auIn 0.7s var(--s-ease) both; }
        @keyframes auIn { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        .au-mini { display: none; width: 44px; margin-bottom: 36px; }
        .au-eyebrow { display: flex; align-items: center; gap: 12px; color: var(--s-dim); }
        .au-eyebrow i { width: 22px; height: 2px; background: var(--s-accent); }
        .au-title { font-family: var(--fd); font-weight: 700; text-transform: uppercase; font-size: clamp(2.6rem, 4.4vw, 3.8rem); line-height: 1.02; margin: 16px 0 0; letter-spacing: -0.01em; }
        .au-title span { color: transparent; -webkit-text-stroke: 1.5px rgba(255,255,255,0.55); }
        .au-desc { margin-top: 18px; max-width: 40ch; }

        .au-form { display: flex; flex-direction: column; gap: 22px; margin-top: clamp(28px, 5vh, 44px); }
        .au-pass { position: relative; }
        .au-pass .s-input { padding-right: 52px; }
        .s-page .au-eye { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; background: none; border: none; color: var(--s-mute); cursor: pointer; transition: color 0.2s; }
        .s-page .au-eye:hover { color: #fff; }
        .au-row { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
        .s-page .au-textbtn { background: none; border: none; padding: 6px 0; font: inherit; font-size: 0.62rem; font-weight: 800; letter-spacing: 0.2em; text-transform: uppercase; color: var(--s-mute); cursor: pointer; display: inline-flex; align-items: center; gap: 8px; text-decoration: none; transition: color 0.2s; }
        .s-page .au-textbtn:hover { color: #fff; }
        .au-submit { width: 100%; margin-top: 6px; }
        .au-submit:disabled { cursor: progress; opacity: 0.7; }
        .au-spin { animation: auSpin 0.9s linear infinite; }
        @keyframes auSpin { to { transform: rotate(360deg); } }
        .au-msg { padding: 14px 16px; font-size: 0.86rem; line-height: 1.6; border: 1px solid; }
        .au-msg--err { color: #ff8a8a; border-color: rgba(239,53,53,0.35); background: rgba(239,53,53,0.07); }
        .au-msg--ok  { color: #e6dcff; border-color: rgba(155,92,255,0.45); background: rgba(155,92,255,0.08); }
        .au-msg strong { color: #fff; }
        .au-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; border-top: 1px solid var(--s-line-2); }
        .au-stats > div { padding: 18px 0 0; }
        .au-stats > div + div { padding-left: clamp(16px, 2vw, 28px); border-left: 1px solid var(--s-line); }
        .au-stats dd { margin: 0; font-family: var(--fd); font-weight: 700; font-size: clamp(1.8rem, 2.6vw, 2.4rem); line-height: 1; color: #fff; font-variant-numeric: tabular-nums; }
        .au-stats dt { margin-top: 10px; order: 2; font-size: 0.56rem; font-weight: 800; letter-spacing: 0.24em; text-transform: uppercase; color: var(--s-mute); }
        .au-stats > div { display: flex; flex-direction: column-reverse; justify-content: flex-end; }
        .au-stats-acc dd { color: var(--s-accent); }
        .au-signup { font-size: 0.86rem; color: var(--s-mute); }
        .au-signup a { margin-left: 6px; color: #fff; font-weight: 700; text-decoration: none; border-bottom: 1px solid var(--s-accent); padding-bottom: 2px; transition: border-color 0.2s, color 0.2s; }
        .au-signup a:hover { color: var(--s-accent); }
        .au-foot { margin-top: clamp(28px, 5vh, 44px); padding-top: 20px; border-top: 1px solid var(--s-line); display: flex; justify-content: space-between; align-items: center; gap: 14px 24px; flex-wrap: wrap; }

        @media (max-width: 860px) {
          .au { grid-template-columns: minmax(0, 1fr); }
          .au-brand { display: none; }
          .au-main { align-items: flex-start; padding-top: clamp(40px, 9vh, 80px); }
          .au-mini { display: block; }
        }
        @media (prefers-reduced-motion: reduce) { .au-card { animation: none; } }
      `}</style>
    </div>
  )
}

export function PasswordInput({ value, onChange, id, autoComplete, placeholder = '••••••••' }: {
  value: string; onChange: (v: string) => void; id: string; autoComplete: string; placeholder?: string
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="au-pass">
      <input id={id} name={id} className="s-input" type={show ? 'text' : 'password'} value={value}
        onChange={e => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} />
      <button type="button" className="au-eye" onClick={() => setShow(s => !s)} aria-label={show ? 'Sakrij lozinku' : 'Prikaži lozinku'}>
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  )
}

export function SubmitButton({ loading, label, loadingLabel }: { loading: boolean; label: string; loadingLabel: string }) {
  return (
    <button type="submit" className="s-btn au-submit" disabled={loading}>
      {loading ? <><Loader2 size={15} className="au-spin" /> {loadingLabel}</> : <>{label} <span className="s-arrow" aria-hidden>→</span></>}
    </button>
  )
}

export { ArrowLeft }
