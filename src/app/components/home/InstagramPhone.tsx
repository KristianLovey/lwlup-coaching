import Image from 'next/image'
import { ChevronLeft, Grid3x3, Home, Link2, Search, PlusSquare, Film, User } from 'lucide-react'
import { INSTAGRAM_POSTS, INSTAGRAM_PROFILE } from '@/lib/galleries'
import { LEGAL } from '@/lib/legal'

export type InstagramPhoneLabels = { posts: string; followers: string; following: string; follow: string; message: string }

/**
 * Mobitel s Instagram profilom kluba (sekcija "Kako do nas" na naslovnici).
 * Profil je složen od stvarnih podataka (INSTAGRAM_PROFILE) i zadnjih objava (INSTAGRAM_POSTS).
 * Ukras (aria-hidden): akciju nosi tekst i gumb pokraj mobitela.
 */
export default function InstagramPhone({ labels }: { labels: InstagramPhoneLabels }) {
  const P = INSTAGRAM_PROFILE
  const stats = [[P.posts, labels.posts], [P.followers, labels.followers], [P.following, labels.following]] as const
  return (
    <div className="ig-phone" aria-hidden>
      <div className="ig-screen">
        <div className="ig-prof">
          <div className="ig-bar"><ChevronLeft size={14} /><b>{LEGAL.instagramHandle.replace('@', '')}</b><span /></div>
          <div className="ig-head">
            <span className="ig-av"><Image src="/slike/logopng.png" alt="" width={44} height={32} /></span>
            <div className="ig-stats">
              {stats.map(([n, l]) => <span key={l}><b>{n}</b>{l}</span>)}
            </div>
          </div>
          <div className="ig-bio">
            <b>{P.name}</b>
            <span className="ig-cat">{P.category}</span>
            {P.bio.map(line => <span key={line}>{line}</span>)}
            <span className="ig-link"><Link2 size={9} strokeWidth={2.6} />{P.link}</span>
          </div>
          <div className="ig-btns"><span className="ig-follow">{labels.follow}</span><span className="ig-msg">{labels.message}</span></div>
          <div className="ig-gtab"><Grid3x3 size={12} /></div>
          <div className="ig-grid">
            {INSTAGRAM_POSTS.slice(0, 9).map(src => (
              <span key={src} className="ig-cell"><Image src={src} alt="" fill sizes="150px" quality={75} style={{ objectFit: 'cover', objectPosition: 'top' }} /></span>
            ))}
          </div>
          <div className="ig-tabs"><Home size={14} /><Search size={14} /><PlusSquare size={14} /><Film size={14} /><User size={14} /></div>
        </div>
      </div>
    </div>
  )
}
