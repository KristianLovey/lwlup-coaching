'use client'
import { useEffect, useRef } from 'react'

/**
 * Noćno nebo za hero: zvijezde u tri sloja dubine koje trepere i vrlo polako
 * padaju (bliži sloj brže, pa se dobije paralaksa), a povremeno preleti
 * zvijezda padalica s ljubičastim repom. Ideja je kao Aceternityjev
 * "Shooting Stars and Stars Background", ali napisano ručno (canvas, bez
 * ovisnosti) i stilizirano tokenima stranice.
 *
 * Zvijezde su u normaliziranim koordinatama (0–1), pa promjena veličine
 * prozora ne premješta nebo. Petlja radi samo dok je canvas na ekranu i
 * kartica vidljiva, i tek nakon `startDelay` (da ne krade glavnu nit
 * animacijama koje se tada odvijaju). prefers-reduced-motion i html[data-perf]
 * dobivaju jednu mirnu sliku neba, bez animacije.
 */

type Star = { x: number; y: number; r: number; a: number; tw: number; ph: number; vy: number; tint: boolean; halo: boolean }
type Meteor = { x: number; y: number; vx: number; vy: number; len: number; life: number; age: number; w: number }

const rand = (a: number, b: number) => a + Math.random() * (b - a)

export default function StarSky({ className, meteors = true, density = 1, startDelay = 0 }: {
  className?: string; meteors?: boolean; density?: number
  /** ms do pokretanja animacije (do tada mirna slika); na naslovnici čeka da se znak iscrta */
  startDelay?: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = ref.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    const perf = () => document.documentElement.hasAttribute('data-perf')
    let w = 0, h = 0, area = 0
    let stars: Star[] = []
    let ms: Meteor[] = []
    let raf = 0, last = 0, running = false, onScreen = false, allowed = startDelay <= 0
    let nextMeteor = performance.now() + startDelay + 600

    const seed = () => {
      const count = Math.max(50, Math.min(320, Math.round((w * h) / 5200 * density)))
      stars = Array.from({ length: count }, () => {
        const l = Math.random()
        const near = l > 0.93, mid = !near && l > 0.7
        return {
          x: Math.random(), y: Math.random(),
          r: near ? rand(1.1, 1.6) : mid ? rand(0.7, 1.05) : rand(0.35, 0.7),
          a: near ? rand(0.65, 0.95) : mid ? rand(0.35, 0.7) : rand(0.16, 0.42),
          tw: rand(0.35, 1.3), ph: rand(0, Math.PI * 2),
          vy: near ? 7 : mid ? 3.6 : 1.6,           // px/s: nebo polako "pada"
          tint: Math.random() < 0.2, halo: near,
        }
      }).sort((a, b) => Number(a.tint) - Number(b.tint)) // manje promjena fillStyle
    }

    const spawn = () => {
      const k = Math.max(0.6, Math.min(1.2, w / 1440))
      const ang = rand(146, 160) * Math.PI / 180     // dolje-lijevo, blago
      const sp = rand(520, 820) * k
      ms.push({
        x: rand(w * 0.38, w * 1.04), y: rand(-h * 0.04, h * 0.42),
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        len: rand(90, 190) * k, life: rand(0.75, 1.2), age: 0, w: rand(1, 1.6),
      })
    }

    const draw = (t: number, dt: number) => {
      ctx.clearRect(0, 0, w, h)
      let fill = ''
      for (const s of stars) {
        if (dt) {
          s.y += (s.vy * dt) / h
          if (s.y > 1.01) { s.y -= 1.02; s.x = Math.random() }
        }
        const x = s.x * w, y = s.y * h
        const tw = 0.55 + 0.45 * Math.sin(t * 0.001 * s.tw + s.ph)
        const col = s.tint ? '#cbb2ff' : '#ffffff'
        if (col !== fill) { ctx.fillStyle = col; fill = col }
        if (s.halo) {
          ctx.globalAlpha = s.a * tw * 0.14
          ctx.beginPath(); ctx.arc(x, y, s.r * 3.2, 0, Math.PI * 2); ctx.fill()
        }
        ctx.globalAlpha = s.a * tw
        if (s.r < 0.8) ctx.fillRect(x - s.r, y - s.r, s.r * 2, s.r * 2)
        else { ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill() }
      }

      if (meteors && dt) {
        for (const m of ms) {
          m.age += dt; m.x += m.vx * dt; m.y += m.vy * dt
          const p = m.age / m.life
          const fade = p < 0.15 ? p / 0.15 : p > 0.65 ? Math.max(0, (1 - p) / 0.35) : 1
          const sp = Math.hypot(m.vx, m.vy)
          const tx = m.x - (m.vx / sp) * m.len, ty = m.y - (m.vy / sp) * m.len
          const g = ctx.createLinearGradient(m.x, m.y, tx, ty)
          g.addColorStop(0, 'rgba(255,255,255,0.95)')
          g.addColorStop(0.2, 'rgba(203,178,255,0.6)')
          g.addColorStop(1, 'rgba(155,92,255,0)')
          ctx.globalAlpha = fade
          ctx.strokeStyle = g; ctx.lineWidth = m.w; ctx.lineCap = 'round'
          ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(tx, ty); ctx.stroke()
          const hg = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, 7)
          hg.addColorStop(0, 'rgba(235,225,255,0.9)')
          hg.addColorStop(1, 'rgba(155,92,255,0)')
          ctx.fillStyle = hg; fill = ''
          ctx.beginPath(); ctx.arc(m.x, m.y, 7, 0, Math.PI * 2); ctx.fill()
        }
        ms = ms.filter(m => m.age < m.life)
        if (t > nextMeteor) { spawn(); nextMeteor = t + rand(1800, 4200) }
      }
      ctx.globalAlpha = 1
    }

    const still = () => reduce.matches || perf()

    const frame = (t: number) => {
      if (still()) { running = false; draw(t, 0); return }
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0
      last = t
      draw(t, dt)
      raf = requestAnimationFrame(frame)
    }
    const start = () => {
      if (running || !allowed || still()) return
      running = true; last = 0
      raf = requestAnimationFrame(frame)
    }
    const stop = () => { running = false; cancelAnimationFrame(raf) }
    const update = () => (onScreen && !document.hidden ? start() : stop())

    const resize = () => {
      const r = cv.getBoundingClientRect()
      if (!r.width || !r.height) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = r.width; h = r.height
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      // novo nebo samo kad se površina bitno promijeni (ne na svaki resize)
      const a = w * h
      if (!stars.length || a > area * 1.5 || a < area / 1.5) { area = a; seed() }
      if (!running) draw(performance.now(), 0)
    }

    const ro = new ResizeObserver(resize)
    ro.observe(cv)
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; update() })
    io.observe(cv)
    document.addEventListener('visibilitychange', update)
    const onMotion = () => { if (still()) { stop(); draw(performance.now(), 0) } else update() }
    reduce.addEventListener('change', onMotion)
    resize()
    const delay = allowed ? 0 : window.setTimeout(() => { allowed = true; update() }, startDelay)

    return () => {
      clearTimeout(delay)
      stop(); ro.disconnect(); io.disconnect()
      document.removeEventListener('visibilitychange', update)
      reduce.removeEventListener('change', onMotion)
    }
  }, [meteors, density, startDelay])

  return <canvas ref={ref} className={className} aria-hidden />
}
