'use client'
// Zajednički dijelovi planera: prozor u izgledu klasičnog editora (Radix Dialog,
// na mobitelu Vaul), oznaka zamora, polja i formatiranje brojeva.
import * as Dialog from '@radix-ui/react-dialog'
import { Drawer } from 'vaul'
import { createContext, useContext } from 'react'
import { X } from 'lucide-react'
import { useMediaQuery } from '@/components/ui/use-media-query'
import type { Level } from './catalog'
import { LEVEL_LABEL } from './model'

/** Korijen .lwl-admin-os: portali nasljeđuju tokene panela. */
export const PortalCtx = createContext<HTMLElement | null>(null)

export function PlDialog({ open, onClose, title, eyebrow, wide, children }: {
  open: boolean
  onClose: () => void
  title: React.ReactNode
  eyebrow?: React.ReactNode
  wide?: boolean
  children: React.ReactNode
}) {
  const container = useContext(PortalCtx)
  const mobile = useMediaQuery('(max-width: 640px)')
  const head = (T: typeof Dialog.Title | typeof Drawer.Title, C: typeof Dialog.Close | typeof Drawer.Close) => (
    <div className="tp-modal-h">
      <div>
        {eyebrow && <div className="tp-eyebrow"><span>{eyebrow}</span></div>}
        <T className="tp-h2">{title}</T>
      </div>
      <C className="tp-icon" aria-label="Zatvori"><X size={16} /></C>
    </div>
  )
  if (mobile) {
    return (
      <Drawer.Root open={open} onOpenChange={o => { if (!o) onClose() }}>
        <Drawer.Portal container={container}>
          <Drawer.Overlay className="ui-scrim" />
          <Drawer.Content className="tp-modal pl-modal pl-sheet" aria-describedby={undefined}>
            <div className="pl-sheet-grip" aria-hidden />
            {head(Drawer.Title, Drawer.Close)}
            <div className="tp-modal-b pl-modal-b" data-vaul-no-drag="">{children}</div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    )
  }
  return (
    <Dialog.Root open={open} onOpenChange={o => { if (!o) onClose() }}>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="tp-scrim">
          <Dialog.Content className={'tp-modal pl-modal' + (wide ? ' wide' : '')} aria-describedby={undefined}>
            {head(Dialog.Title, Dialog.Close)}
            <div className="tp-modal-b pl-modal-b">{children}</div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function LevelBadge({ level, onClick, full }: { level: Level; onClick?: () => void; full?: boolean }) {
  const text = full ? `L${level} · ${LEVEL_LABEL[level]}` : `L${level}`
  if (!onClick) return <span className={`pl-level l${level}`}>{text}</span>
  return (
    <button type="button" className={`pl-level l${level} is-btn`} onClick={onClick} title="Kako čitati levele?">
      {text}{!full && <span className="pl-level-i" aria-hidden>i</span>}
    </button>
  )
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <label className="tp-field pl-field">
      <span className="tp-label">{label}</span>
      {children}
      {hint && <span className="pl-field-h">{hint}</span>}
    </label>
  )
}

/** Broj iz polja: decimalni zarez ili točka, prazno = null. */
export const parseNum = (s: string): number | null => {
  const t = s.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** 162,5 · 90 · prazno kao '–'. */
export const kgText = (n: number | null | undefined): string => (n == null ? '–' : String(Math.round(n * 100) / 100).replace('.', ','))
export const numText = (n: number | null | undefined): string => (n == null ? '' : String(n).replace('.', ','))

