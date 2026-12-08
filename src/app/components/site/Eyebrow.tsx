import type { ReactNode } from 'react'

/** Oznaka sekcije: naglasna crtica, opcionalni redni broj, tekst velikim slovima (site.css .s-eyebrow). */
export function Eyebrow({ idx, children, className = '' }: { idx?: string; children: ReactNode; className?: string }) {
  return (
    <div className={'s-eyebrow ' + className}>
      {idx && <><span className="s-idx">{idx}</span><span className="s-sep" /></>}
      {children}
    </div>
  )
}
