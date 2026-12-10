'use client'
import { useState, type CSSProperties } from 'react'
import Image from 'next/image'
import * as Dialog from '@radix-ui/react-dialog'
import { Drawer } from 'vaul'
import { Plus, X } from 'lucide-react'
import { useLanguage } from '@/context/LanguageContext'
import type { TranslationKey } from '@/lib/i18n'
import { useMediaQuery } from '@/components/ui/use-media-query'
import { useReveal } from './site/use-reveal'

/**
 * Powerlifting ukratko + tri discipline (SBD).
 *
 * Kartica otvara tehničku analizu: fotografija s numeriranim točkama i popis
 * ključnih točaka. Na računalu je to Radix Dialog, na mobitelu bottom sheet
 * (vaul) — oba zaključaju skrol, zatvaraju se na Escape / povlačenjem i drže
 * fokus unutra. Točke su u postocima okvira koji ima točan omjer fotografije,
 * pa stoje na istom mjestu na svakoj širini.
 */
type Point = { top: string; left: string; label: TranslationKey; desc: TranslationKey }
type Lift = {
  key: 'squat' | 'bench' | 'dead'
  name: string
  num: string
  img: string; w: number; h: number
  alt: string
  cardPos: string
  sub: TranslationKey
  muscles: TranslationKey
  cue: string
  points: Point[]
}

const CARD_Q = 65
const CARD_SIZES = '(max-width: 768px) 84vw, 34vw'

const P = (top: string, left: string, base: string): Point => ({ top, left, label: `${base}.label` as TranslationKey, desc: `${base}.desc` as TranslationKey })

const LIFTS: Lift[] = [
  {
    key: 'squat', name: 'SQUAT', num: '01',
    img: '/slike/squat.jpg', w: 1600, h: 2400,
    alt: 'Natjecatelj sa šipkom na leđima izvodi čučanj na powerlifting natjecanju, uz pomoćnike sa strane',
    cardPos: '50% 45%',
    sub: 'bt.squat.sub', muscles: 'bt.squat.muscles', cue: 'Chest up. Knees out. Drive.',
    points: [P('33%', '50%', 'bt.squat.p0'), P('46%', '45%', 'bt.squat.p1'), P('62%', '44%', 'bt.squat.p2'), P('76%', '48%', 'bt.squat.p3')],
  },
  {
    key: 'bench', name: 'BENCH PRESS', num: '02',
    img: '/slike/bench.jpg', w: 2400, h: 1600,
    alt: 'Natjecatelj izvodi bench press na natjecateljskoj klupi, uz pomoćnike na platformi',
    cardPos: '36% 50%',
    sub: 'bt.bench.sub', muscles: 'bt.bench.muscles', cue: 'Arch. Leg drive. Stay tight.',
    points: [P('26%', '42%', 'bt.bench.p0'), P('60%', '30%', 'bt.bench.p1'), P('50%', '47%', 'bt.bench.p2'), P('60%', '53%', 'bt.bench.p3'), P('80%', '67%', 'bt.bench.p4')],
  },
  {
    key: 'dead', name: 'DEADLIFT', num: '03',
    img: '/slike/deadlift.jpg', w: 1600, h: 2400,
    alt: 'Natjecatelj u završnom, zaključanom položaju mrtvog dizanja na natjecanju',
    cardPos: '50% 38%',
    sub: 'bt.dead.sub', muscles: 'bt.dead.muscles', cue: 'Push floor away. Bar stays close.',
    points: [P('34%', '30%', 'bt.dead.p0'), P('45%', '44%', 'bt.dead.p1'), P('57%', '58%', 'bt.dead.p2'), P('60%', '34%', 'bt.dead.p3'), P('75%', '56%', 'bt.dead.p4')],
  },
]

function LiftDetail({ lift, onClose, TitleEl }: { lift: Lift; onClose: () => void; TitleEl: typeof Dialog.Title }) {
  const { t } = useLanguage()
  const [active, setActive] = useState<number | null>(null)
  const landscape = lift.w > lift.h
  const cur = active !== null ? lift.points[active] : null
  return (
    <div className={'btm' + (landscape ? ' btm--land' : '')}>
      <div className="btm-head">
        <div className="btm-head-row">
          <div>
            <div className="s-label">{t('bt.technical')} · {lift.num}</div>
            <TitleEl className="btm-title">{lift.name}</TitleEl>
            <p className="btm-sub">{t(lift.sub)}</p>
          </div>
          <button type="button" className="btm-x" onClick={onClose} aria-label={t('bt.close')}><X size={18} /></button>
        </div>
        <div className="btm-meta">
          <span>{t(lift.muscles)}</span>
          <span className="btm-cue">“{lift.cue}”</span>
        </div>
      </div>

      <div className="btm-media">
        <div className="btm-img" style={{ aspectRatio: `${lift.w} / ${lift.h}`, '--ar': lift.w / lift.h } as CSSProperties}>
          {/* Isti quality i sizes kao slika na kartici: preglednik odabere istu datoteku
              iz srcseta koja je već učitana, pa se modal otvara bez čekanja. */}
          <Image src={lift.img} alt={lift.alt} fill quality={CARD_Q} sizes={CARD_SIZES} style={{ objectFit: 'cover' }} />
          <span className="btm-shade" />
          {lift.points.map((p, i) => (
            <button key={i} type="button" className={'btm-dot' + (active === i ? ' on' : '')}
              style={{ top: p.top, left: p.left }}
              aria-label={`${i + 1}. ${t(p.label)}`} aria-pressed={active === i}
              onMouseEnter={() => setActive(i)}
              onClick={() => setActive(a => (a === i ? null : i))}>
              {i + 1}
            </button>
          ))}
          <div className={'btm-cap' + (cur ? ' on' : '')} aria-live="polite">
            {cur && (<>
              <div className="btm-cap-l"><span>{String((active ?? 0) + 1).padStart(2, '0')}</span>{t(cur.label)}</div>
              <p>{t(cur.desc)}</p>
            </>)}
          </div>
        </div>
      </div>

      <div className="btm-points">
        <div className="s-label btm-kp">{t('bt.keypoints')}</div>
        <ol className="btm-list">
          {lift.points.map((p, i) => (
            <li key={i}>
              <button type="button" className={active === i ? 'on' : ''} aria-pressed={active === i}
                onMouseEnter={() => setActive(i)} onClick={() => setActive(a => (a === i ? null : i))}>
                <span className="btm-n">{i + 1}</span>
                <span className="btm-txt">
                  <span className="btm-l">{t(p.label)}</span>
                  <span className="btm-d">{t(p.desc)}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}

export default function BigThree({ index = '04' }: { index?: string }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState<Lift['key'] | null>(null)
  const mobile = useMediaQuery('(max-width: 768px)')
  const head = useReveal()
  const cards = useReveal()
  const lift = LIFTS.find(l => l.key === open) ?? null
  const close = () => setOpen(null)

  return (
    <section id="info" className="s-section s-section--alt bt3">
      <div className="s-wrap">
        {/* Raspored je složen da cijela sekcija stane u jedan ekran kad se do nje
            dođe iz izbornika: naslov + opis u jednom redu, pa pravila kao prvi
            stupac uz tri discipline. */}
        <div ref={head.ref} className={'s-head bt3-head ' + head.cls}>
          <div>
            <div className="s-eyebrow"><span className="s-idx">{index}</span><span className="s-sep" />{t('bt.eyebrow')}</div>
            <h2 className="s-h2">{t('bt.title1')}<br /><span className="s-dimword">{t('bt.title2')}</span></h2>
          </div>
          <p className="s-lead">{t('bt.desc')}</p>
        </div>

        <div className="bt3-bar">
          <div className="bt3-sbd">SBD <span>· BIG THREE</span></div>
          <i aria-hidden />
          <p className="s-body">{t('bt.click_desc')}</p>
        </div>

        <div className="bt3-row">
          <ol className="bt3-rules s-card">
            {(['bt.item0', 'bt.item1', 'bt.item2'] as const).map((k, i) => (
              <li key={k}>
                <span className="bt3-rn">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <div className="bt3-rt">{t(`${k}.title` as TranslationKey)}</div>
                  <p className="s-body">{t(`${k}.desc` as TranslationKey)}</p>
                </div>
              </li>
            ))}
          </ol>

        <div ref={cards.ref} className="bt3-grid">
          {LIFTS.map((l, i) => (
            <button key={l.key} type="button" className={'bt3-card ' + cards.cls} style={{ '--d': `${i * 90}ms` } as CSSProperties}
              onClick={() => setOpen(l.key)} aria-haspopup="dialog" aria-label={`${l.name}: ${t('bt.explore')}`}>
              <span className="bt3-img">
                <Image src={l.img} alt="" fill quality={CARD_Q} sizes={CARD_SIZES} style={{ objectFit: 'cover', objectPosition: l.cardPos }} />
              </span>
              <span className="bt3-shade" />
              <span className="bt3-num">{l.num}</span>
              <span className="bt3-body">
                <span className="bt3-sub">{t(l.sub)}</span>
                <span className="bt3-name">{l.name}</span>
                <span className="bt3-mus">{t(l.muscles)}</span>
                <span className="bt3-foot">
                  <span className="bt3-cue">“{l.cue}”</span>
                  <span className="bt3-go"><Plus size={14} strokeWidth={2.5} /> {t('bt.explore')}</span>
                </span>
              </span>
            </button>
          ))}
        </div>
        </div>
      </div>

      {/* Desktop: Radix Dialog */}
      {!mobile && (
        <Dialog.Root open={!!lift} onOpenChange={o => { if (!o) close() }}>
          <Dialog.Portal>
            <Dialog.Overlay className="btm-overlay" />
            <Dialog.Content className="btm-dialog" aria-describedby={undefined}>
              {lift && <LiftDetail key={lift.key} lift={lift} onClose={close} TitleEl={Dialog.Title} />}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}

      {/* Mobitel: bottom sheet */}
      {mobile && (
        <Drawer.Root open={!!lift} onOpenChange={o => { if (!o) close() }}>
          <Drawer.Portal>
            <Drawer.Overlay className="btm-overlay" />
            <Drawer.Content className="btm-sheet" aria-describedby={undefined}>
              <div className="btm-handle" aria-hidden />
              <div className="btm-scroll">
                {lift && <LiftDetail key={lift.key} lift={lift} onClose={close} TitleEl={Drawer.Title as typeof Dialog.Title} />}
              </div>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      )}

      <style>{`
        .bt3-head > p { max-width: 52ch; }
        .bt3-bar { display: flex; align-items: center; gap: clamp(16px, 2vw, 28px); margin-bottom: clamp(14px, 2.2vh, 22px); }
        .bt3-bar > i { flex: 1; height: 1px; background: var(--s-line); }
        .bt3-bar > p { margin: 0; max-width: 40ch; font-size: 0.84rem; line-height: 1.55; text-align: right; }
        .bt3-sbd { font-family: var(--fd); font-weight: 700; font-size: clamp(1.4rem, 2.2vw, 2rem); line-height: 1; white-space: nowrap; }
        .bt3-sbd span { color: rgba(255,255,255,0.32); }

        /* pravila (1 stupac) + tri discipline; kartice su visoke koliko dopušta ekran */
        .bt3-row { display: grid; grid-template-columns: minmax(0, 1.16fr) minmax(0, 3fr); gap: clamp(12px, 1.6vw, 20px); align-items: stretch; }
        .bt3-rules { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
        .bt3-rules li { flex: 1; display: grid; grid-template-columns: 30px minmax(0, 1fr); gap: 10px; align-content: start; padding: clamp(14px, 2vh, 22px) clamp(16px, 1.6vw, 22px); border-top: 1px solid var(--s-line); }
        .bt3-rules li:first-child { border-top: none; }
        .bt3-rn { font-family: var(--fd); font-weight: 700; font-size: 1rem; color: var(--s-accent); line-height: 1.3; }
        .bt3-rt { font-size: 0.7rem; font-weight: 800; letter-spacing: 0.16em; color: #fff; margin-bottom: 8px; text-transform: uppercase; line-height: 1.4; }
        .bt3-rules .s-body { font-size: 0.84rem; line-height: 1.6; }

        .bt3-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: clamp(12px, 1.6vw, 20px); }
        .bt3-card {
          position: relative; display: block; width: 100%; padding: 0; margin: 0;
          border: 1px solid var(--s-line-2); background: #161616; color: #fff; text-align: left; cursor: pointer; overflow: hidden;
          font: inherit; box-shadow: var(--s-card-shadow);
        }
        /* Visina: omjer 4:5.4 (padding u % širine), ali najviše koliko dopušta ekran.
           Bez aspect-ratio na samoj kartici, pa se u redu rastegne do visine stupca
           s pravilima kad je on viši (npr. dulji engleski tekst). */
        .bt3-card::before { content: ''; display: block; padding-top: max(320px, min(135%, calc(100svh - 470px))); }
        .bt3-card.s-rv { transition: opacity 0.9s var(--s-ease), transform 0.9s var(--s-ease), border-color 0.3s; transition-delay: var(--d, 0ms), var(--d, 0ms), 0s; }
        .bt3-img { position: absolute; inset: 0; }
        .bt3-img img { transition: transform 0.9s var(--s-ease); filter: grayscale(0.25) contrast(1.05); }
        .bt3-shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(10,10,10,0.25) 0%, rgba(10,10,10,0) 30%, rgba(10,10,10,0.55) 58%, rgba(10,10,10,0.96) 100%); }
        .bt3-num { position: absolute; top: 18px; left: 20px; font-family: var(--fd); font-weight: 700; font-size: 0.9rem; letter-spacing: 0.14em; padding: 6px 9px; background: #0a0a0a; border: 1px solid var(--s-line-2); }
        .bt3-body { position: absolute; left: 0; right: 0; bottom: 0; padding: clamp(18px, 2vw, 26px); display: flex; flex-direction: column; }
        .bt3-sub { font-size: 0.58rem; font-weight: 700; letter-spacing: 0.2em; line-height: 1.5; text-transform: uppercase; color: rgba(255,255,255,0.7); }
        .bt3-name { font-family: var(--fd); font-weight: 700; font-size: clamp(1.7rem, 2.3vw, 2.35rem); line-height: 1; margin: 10px 0 10px; white-space: nowrap; }
        .bt3-mus { font-size: 0.78rem; color: rgba(255,255,255,0.68); line-height: 1.5; }
        .bt3-foot { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; margin-top: 16px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,0.16); }
        .bt3-cue { font-size: 0.74rem; font-style: italic; line-height: 1.45; color: rgba(255,255,255,0.6); }
        .bt3-go { display: inline-flex; align-items: center; gap: 6px; flex-shrink: 0; font-size: 0.6rem; font-weight: 800; letter-spacing: 0.18em; padding: 8px 10px; background: #fff; color: #000; transition: background 0.25s, color 0.25s; }
        .bt3-card:hover { border-color: rgba(255,255,255,0.45); }
        .bt3-card:hover .bt3-img img { transform: scale(1.05); }
        .bt3-card:hover .bt3-go { background: var(--s-accent); color: #fff; }

        /* uži ekrani: pravila kao vodoravna traka iznad kartica */
        @media (max-width: 1100px) {
          .bt3-row { grid-template-columns: minmax(0, 1fr); }
          .bt3-rules { flex-direction: row; }
          .bt3-rules li { border-top: none; border-left: 1px solid var(--s-line); }
          .bt3-rules li:first-child { border-left: none; }
        }
        @media (max-width: 768px) {
          .bt3-bar { flex-wrap: wrap; }
          .bt3-bar > i { display: none; }
          .bt3-bar > p { text-align: left; max-width: none; flex-basis: 100%; }
          .bt3-rules { flex-direction: column; }
          .bt3-rules li { border-left: none; border-top: 1px solid var(--s-line); }
          .bt3-rules li:first-child { border-top: none; }

          .bt3-grid {
            display: flex; overflow-x: auto; scroll-snap-type: x mandatory; gap: 12px;
            margin: 0 -20px; padding: 0 20px 6px; scrollbar-width: none;
          }
          .bt3-grid::-webkit-scrollbar { display: none; }
          .bt3-card { flex: 0 0 84%; scroll-snap-align: center; }
          .bt3-card::before { padding-top: 130%; }
        }

        /* ── Modal / sheet ─────────────────────────────── */
        .btm-overlay { position: fixed; inset: 0; z-index: 2000; background: rgba(0,0,0,0.82); animation: btmFade 0.25s ease; }
        .btm-dialog {
          position: fixed; z-index: 2001; left: 50%; top: 50%; transform: translate(-50%, -50%);
          width: min(1120px, calc(100vw - 48px)); max-height: calc(100vh - 48px);
          background: #121212; border: 1px solid rgba(255,255,255,0.16); color: #fff;
          box-shadow: 0 60px 120px -20px rgba(0,0,0,0.9); overflow: hidden; display: flex;
          font-family: var(--fm); animation: btmIn 0.4s cubic-bezier(0.16,1,0.3,1);
        }
        .btm-dialog:focus { outline: none; }
        .btm { display: grid; width: 100%; min-height: 0; grid-template-columns: auto minmax(320px, 1fr); grid-template-rows: auto minmax(0, 1fr); grid-template-areas: "media head" "media points"; }
        .btm-head { grid-area: head; border-left: 1px solid rgba(255,255,255,0.1); border-bottom: 1px solid rgba(255,255,255,0.1); }
        .btm-points { grid-area: points; border-left: 1px solid rgba(255,255,255,0.1); overflow-y: auto; min-height: 0; }
        .btm-media { grid-area: media; background: #000; display: flex; align-items: center; justify-content: center; min-height: 0; }
        .btm-img { position: relative; height: min(calc(100vh - 50px), 860px); max-width: 620px; overflow: hidden; }
        .btm--land { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto auto; grid-template-areas: "media" "head" "points"; overflow-y: auto; }
        .btm--land .btm-head, .btm--land .btm-points { border-left: none; }
        .btm--land .btm-points { overflow: visible; }
        /* Ležeća slika (bench): red se ne smije stisnuti ispod slike (inače slika prelazi
           preko naslova), a širina prati omjer pa se slika ne reže i točke ostaju na mjestu. */
        .btm--land .btm-media { min-height: auto; }
        .btm--land .btm-img { height: auto; width: min(100%, calc(60vh * var(--ar))); max-width: none; }
        .btm-shade { position: absolute; inset: 0; background: linear-gradient(180deg, transparent 55%, rgba(0,0,0,0.7)); pointer-events: none; }
        .btm-dot {
          position: absolute; transform: translate(-50%, -50%); z-index: 2;
          width: 30px; height: 30px; border-radius: 50%; padding: 0;
          display: flex; align-items: center; justify-content: center;
          font-family: var(--fd); font-size: 0.8rem; font-weight: 700; color: #fff;
          background: rgba(10,10,10,0.72); border: 1.5px solid #fff; cursor: pointer;
          box-shadow: 0 0 0 4px rgba(255,255,255,0.14), 0 4px 14px rgba(0,0,0,0.6);
          transition: transform 0.25s cubic-bezier(0.16,1,0.3,1), background 0.2s, border-color 0.2s, box-shadow 0.2s;
        }
        .btm-dot:hover { transform: translate(-50%, -50%) scale(1.1); }
        .btm-dot.on { background: var(--s-accent); border-color: var(--s-accent); transform: translate(-50%, -50%) scale(1.15); box-shadow: 0 0 0 5px var(--s-accent-glow), 0 4px 14px rgba(0,0,0,0.6); }
        .btm-cap { position: absolute; left: 12px; right: 12px; bottom: 12px; z-index: 3; padding: 14px 16px; background: rgba(10,10,10,0.92); border: 1px solid rgba(255,255,255,0.16); opacity: 0; transform: translateY(8px); transition: opacity 0.25s, transform 0.3s cubic-bezier(0.16,1,0.3,1); pointer-events: none; }
        .btm-cap.on { opacity: 1; transform: none; }
        .btm-cap-l { display: flex; gap: 10px; align-items: baseline; font-size: 0.68rem; font-weight: 800; letter-spacing: 0.18em; margin-bottom: 6px; }
        .btm-cap-l span { color: var(--s-accent); font-family: var(--fd); letter-spacing: 0.06em; }
        .btm-cap p { margin: 0; font-size: 0.8rem; line-height: 1.6; color: rgba(255,255,255,0.75); }
        .btm-head-row { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; padding: 26px 28px 18px; }
        .btm-title { margin: 10px 0 0; font-family: var(--fd); font-weight: 700; font-size: clamp(2rem, 3.4vw, 3rem); line-height: 1; color: #fff; }
        .btm-sub { margin: 8px 0 0; font-size: 0.85rem; color: rgba(255,255,255,0.6); }
        .btm-x { flex-shrink: 0; width: 42px; height: 42px; display: flex; align-items: center; justify-content: center; background: transparent; color: #fff; border: 1px solid rgba(255,255,255,0.25); cursor: pointer; transition: background 0.2s, color 0.2s; }
        .btm-x:hover { background: #fff; color: #000; }
        .btm-meta { display: flex; flex-direction: column; gap: 6px; padding: 0 28px 20px; font-size: 0.8rem; color: rgba(255,255,255,0.7); }
        .btm-cue { font-style: italic; color: rgba(255,255,255,0.5); }
        .btm-kp { padding: 20px 28px 8px; }
        .btm-list { list-style: none; margin: 0; padding: 0 16px 20px; }
        .btm--land .btm-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
        .btm-list button { display: grid; grid-template-columns: 28px minmax(0, 1fr); gap: 14px; width: 100%; text-align: left; padding: 14px 12px; background: transparent; border: none; border-top: 1px solid rgba(255,255,255,0.07); color: #fff; cursor: pointer; font: inherit; transition: background 0.2s; }
        .btm-list li:first-child button { border-top: none; }
        .btm-list button:hover, .btm-list button.on { background: rgba(255,255,255,0.05); }
        .btm-n { width: 26px; height: 26px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.3); display: flex; align-items: center; justify-content: center; font-family: var(--fd); font-size: 0.72rem; font-weight: 700; color: rgba(255,255,255,0.75); transition: all 0.2s; }
        .btm-list button.on .btm-n { background: var(--s-accent); border-color: var(--s-accent); color: #fff; }
        .btm-txt { display: flex; flex-direction: column; gap: 5px; }
        .btm-l { font-size: 0.68rem; font-weight: 800; letter-spacing: 0.18em; }
        .btm-d { font-size: 0.82rem; line-height: 1.65; color: rgba(255,255,255,0.64); }

        .btm-sheet {
          position: fixed; z-index: 2001; left: 0; right: 0; bottom: 0;
          max-height: 94dvh; display: flex; flex-direction: column;
          background: #121212; border-top: 1px solid rgba(255,255,255,0.18); color: #fff; font-family: var(--fm);
          outline: none;
        }
        .btm-handle { width: 44px; height: 4px; border-radius: 999px; background: rgba(255,255,255,0.3); margin: 10px auto 8px; flex-shrink: 0; }
        .btm-scroll { overflow-y: auto; overscroll-behavior: contain; padding-bottom: env(safe-area-inset-bottom); }
        .btm-sheet .btm { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto auto auto; grid-template-areas: "head" "media" "points"; }
        .btm-sheet .btm-head, .btm-sheet .btm-points { border-left: none; overflow: visible; }
        .btm-sheet .btm-img { height: auto; width: 100%; max-width: none; }
        .btm-sheet .btm-head-row { padding: 12px 20px 14px; }
        .btm-sheet .btm-meta { padding: 0 20px 16px; }
        .btm-sheet .btm-kp { padding: 16px 20px 6px; }
        .btm-sheet .btm-list { padding: 0 8px 24px; display: block; }

        @keyframes btmFade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes btmIn { from { opacity: 0; transform: translate(-50%, -48%) scale(0.98); } to { opacity: 1; transform: translate(-50%, -50%); } }
        @media (prefers-reduced-motion: reduce) { .btm-overlay, .btm-dialog { animation: none; } .bt3-img img { transition: none; } }
      `}</style>
    </section>
  )
}
