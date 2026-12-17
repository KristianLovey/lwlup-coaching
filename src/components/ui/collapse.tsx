'use client'
import { useLayoutEffect, useEffect, useRef, useState, type ReactNode } from 'react'
import { animate } from 'motion/mini'

// useLayoutEffect na serveru samo ispisuje upozorenje
const useIsoLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Sadržaj koji se glatko otvara i zatvara (visina + prozirnost), umjesto da
 * samo nestane. overflow: hidden vrijedi samo dok animacija traje, da ne odreže
 * tooltipe grafova. Uz prefers-reduced-motion i html[data-perf] nema animacije.
 *
 * motion/mini (nekoliko KB), a ne motion/react (~57 KB): ova komponenta je na
 * javnim stranicama i u oba panela, pa bi je inače skidali svi.
 */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  const [shown, setShown] = useState(open)
  if (open && !shown) setShown(true)
  const ref = useRef<HTMLDivElement>(null)
  const was = useRef(open)
  const run = useRef<{ stop: () => void } | null>(null)
  // dok se zatvara prikazuje zadnji sadržaj, i kad roditelj tada već pošalje prazan
  const kept = useRef(children)
  if (open) kept.current = children

  useIsoLayout(() => {
    const el = ref.current
    if (was.current === open || !el) return
    was.current = open

    const clear = () => { el.style.height = ''; el.style.opacity = ''; el.style.overflow = '' }
    // prekinuto usred animacije: nastavi od trenutne visine
    const mid = run.current != null
    const from = mid || !open ? el.offsetHeight : 0
    const alpha = mid ? Number(getComputedStyle(el).opacity) : open ? 0 : 1
    run.current?.stop()
    run.current = null
    clear()

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-perf')) {
      if (!open) setShown(false)
      return
    }
    const to = open ? el.offsetHeight : 0
    el.style.overflow = 'hidden'
    const a = animate(el, { height: [`${from}px`, `${to}px`], opacity: [alpha, open ? 1 : 0] }, { duration: 0.28, ease: [0.16, 1, 0.3, 1] })
    run.current = a
    a.then(() => {
      if (run.current !== a) return
      run.current = null
      if (open) clear(); else setShown(false)
    })
  }, [open])

  return shown ? <div ref={ref}>{open ? children : kept.current}</div> : null
}
