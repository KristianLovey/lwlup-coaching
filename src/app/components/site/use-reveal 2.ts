'use client'
import { useEffect, useRef, useState } from 'react'

/**
 * Otkrivanje pri skrolanju za javne stranice: element dobiva klasu `s-rv`,
 * a kad uđe u ekran i `s-in` (site.css). Promatra se jednom i odspaja.
 *
 * Bez rezervnog timera koji sve otkrije nakon ~1 s: s njim se animacija ispod
 * prvog ekrana nikad ne vidi. threshold 0 radi i za elemente više od ekrana.
 */
export function useReveal<T extends HTMLElement = HTMLDivElement>(rootMargin = '0px 0px -8% 0px') {
  const ref = useRef<T>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') { setInView(true); return }
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setInView(true); obs.disconnect() }
    }, { threshold: 0, rootMargin })
    obs.observe(el)
    return () => obs.disconnect()
  }, [rootMargin])
  return { ref, inView, cls: inView ? 's-rv s-in' : 's-rv' }
}
