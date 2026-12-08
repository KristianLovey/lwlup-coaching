'use client'
import type { ReactNode } from 'react'
import StarSky from './StarSky'
import { Eyebrow } from './Eyebrow'

/**
 * Zaglavlje javne podstranice (Tim, Treneri, Natjecanja, Rekordi, Upitnik).
 * Isti jezik kao hero naslovnice, ali mirniji: zvijezde bez padalica, svjetlo
 * u boji naglaska iza naslova, fino zrno. `aside` ide desno (brojke, akcije),
 * `children` ispod opisa (npr. filteri).
 */
export default function PageHero({ eyebrow, title, dim, desc, aside, children, compact }: {
  eyebrow: ReactNode
  title: ReactNode
  /** drugi, prigušeni redak naslova */
  dim?: ReactNode
  desc?: ReactNode
  aside?: ReactNode
  children?: ReactNode
  compact?: boolean
}) {
  return (
    <section className={'ph' + (compact ? ' ph--compact' : '')}>
      <div className="ph-bg" aria-hidden />
      <StarSky className="ph-sky" meteors={false} density={0.75} />
      <div className={'s-wrap ph-in' + (aside ? ' ph-in--aside' : '')}>
        <div className="ph-copy">
          <Eyebrow className="ph-up">{eyebrow}</Eyebrow>
          <h1 className="s-h1 ph-title ph-up" style={{ animationDelay: '80ms' }}>
            {title}{dim && <><br /><span className="s-dimword">{dim}</span></>}
          </h1>
          {desc && <p className="s-lead ph-desc ph-up" style={{ animationDelay: '200ms' }}>{desc}</p>}
          {children && <div className="ph-extra ph-up" style={{ animationDelay: '300ms' }}>{children}</div>}
        </div>
        {aside && <div className="ph-aside ph-up" style={{ animationDelay: '260ms' }}>{aside}</div>}
      </div>
    </section>
  )
}
