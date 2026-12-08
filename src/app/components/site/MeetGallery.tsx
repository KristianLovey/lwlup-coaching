'use client'
import { useCallback, useState } from 'react'
import Image from 'next/image'
import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, LazyMotion, domMax, m, useReducedMotion } from 'motion/react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { GalleryPhoto } from '@/lib/galleries'

export type MeetGalleryLabels = { open: string; prev: string; next: string; close: string; of: string }

/**
 * Galerija jednog natjecanja: mreža sličica, klik otvara fotografiju preko cijelog
 * ekrana (Radix Dialog: fokus ostaje unutra, Escape zatvara, scroll stranice stoji).
 * Listanje: strelice na tipkovnici, gumbi, a na mobitelu povlačenje prstom (motion drag).
 */
export function MeetGallery({ photos, title, labels }: { photos: GalleryPhoto[]; title: string; labels: MeetGalleryLabels }) {
  const [index, setIndex] = useState<number | null>(null)
  const [dir, setDir] = useState(1)
  const reduce = useReducedMotion()
  const n = photos.length
  const go = useCallback((d: number) => {
    setDir(d)
    setIndex(i => (i == null ? i : (i + d + n) % n))
  }, [n])
  const cur = index == null ? null : photos[index]

  if (n === 0) return null

  return (
    <div className="s-gal">
      <ul className="s-gal-grid">
        {photos.map((ph, i) => (
          <li key={ph.src}>
            <button type="button" className="s-gal-th" onClick={() => { setDir(1); setIndex(i) }} aria-label={`${labels.open} ${i + 1} ${labels.of} ${n}: ${ph.alt}`}>
              <Image src={ph.src} alt="" fill sizes="(max-width: 640px) 50vw, 220px" quality={50} style={{ objectFit: 'cover' }} />
            </button>
          </li>
        ))}
      </ul>

      <Dialog.Root open={index != null} onOpenChange={o => { if (!o) setIndex(null) }}>
        <Dialog.Portal>
          <Dialog.Overlay className="s-lb-scrim" />
          <Dialog.Content className="s-lb" aria-describedby={undefined}
            onKeyDown={e => {
              if (e.key === 'ArrowRight') { e.preventDefault(); go(1) }
              if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
            }}>
            <div className="s-lb-top">
              <Dialog.Title className="s-lb-t">{title}</Dialog.Title>
              <span className="s-lb-n">{index != null && `${index + 1} / ${n}`}</span>
              <Dialog.Close className="s-lb-btn" aria-label={labels.close}><X size={20} /></Dialog.Close>
            </div>

            <div className="s-lb-stage">
              {/* domMax, ne domAnimation: samo domMax sadrži povlačenje (drag) za listanje prstom */}
              <LazyMotion features={domMax}>
                <AnimatePresence initial={false} custom={dir} mode="popLayout">
                  {cur && (
                    <m.figure key={cur.src} className="s-lb-fig" custom={dir}
                      initial={reduce ? false : { opacity: 0, x: dir * 40 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -40 }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      drag={n > 1 ? 'x' : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.5}
                      onDragEnd={(_, info) => {
                        if (info.offset.x < -70 || info.velocity.x < -500) go(1)
                        else if (info.offset.x > 70 || info.velocity.x > 500) go(-1)
                      }}>
                      <div className="s-lb-img">
                        <Image src={cur.src} alt={cur.alt} fill sizes="100vw" quality={75} priority style={{ objectFit: 'contain' }} draggable={false} />
                      </div>
                    </m.figure>
                  )}
                </AnimatePresence>
              </LazyMotion>
              {n > 1 && <>
                <button type="button" className="s-lb-btn s-lb-prev" onClick={() => go(-1)} aria-label={labels.prev}><ChevronLeft size={22} /></button>
                <button type="button" className="s-lb-btn s-lb-next" onClick={() => go(1)} aria-label={labels.next}><ChevronRight size={22} /></button>
              </>}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
