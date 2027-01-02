'use client'
import { useCallback, useState, type ReactElement, type ReactNode } from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Drawer } from 'vaul'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useMediaQuery } from './use-media-query'

export type Action = { label: string; icon?: ReactNode; danger?: boolean; onSelect: () => void }
export type ActionGroup = { label: string; icon?: ReactNode; items: Action[] }
/** 'sep' = crta; false/null se preskače, pa uvjetne stavke mogu stajati izravno u popisu */
export type ActionItem = Action | ActionGroup | 'sep' | false | null | undefined

const isGroup = (i: Action | ActionGroup): i is ActionGroup => 'items' in i

/** Bez praznih stavki i bez crta na rubu ili jedne do druge. */
function tidy(items: ActionItem[]): (Action | ActionGroup | 'sep')[] {
  const list = items.filter((i): i is Action | ActionGroup | 'sep' => !!i && (i === 'sep' || !isGroup(i) || i.items.length > 0))
  return list.filter((i, n) => i !== 'sep' || (n > 0 && n < list.length - 1 && list[n - 1] !== 'sep'))
}

const stop = (e: React.SyntheticEvent) => e.stopPropagation()

/**
 * Sve sporedne radnje jednog elementa iza jednog gumba (•••). Na računalu je to padajući
 * izbornik, na mobitelu list od dna ekrana s redovima od 52 px (podizbornik se otvara u istom listu).
 * Smije stajati unutar zaglavlja koje se klikom otvara: klikovi iz izbornika ne idu dalje.
 */
export function ActionMenu({ title, items, children, minWidth = 230 }: {
  /** naslov lista na mobitelu */
  title: string
  items: ActionItem[]
  /** gumb koji otvara izbornik */
  children: ReactElement
  minWidth?: number
}) {
  const mobile = useMediaQuery('(max-width: 640px)')
  const [open, setOpen] = useState(false)
  const [sub, setSub] = useState<ActionGroup | null>(null)
  // portal ostaje u korijenu panela, inače izbornik dobije font i boje javnih stranica
  const [host, setHost] = useState<HTMLElement | null>(null)
  const anchor = useCallback((el: HTMLElement | null) => { if (el) setHost(el.closest<HTMLElement>('.lwl-admin-os, .lwl-panel')) }, [])
  const list = tidy(items)

  if (mobile) {
    const pick = (a: Action) => { setOpen(false); a.onSelect() }
    const row = (a: Action) => (
      <button key={a.label} type="button" className={'ui-sheet-i' + (a.danger ? ' danger' : '')} onClick={() => pick(a)}>{a.icon}<span>{a.label}</span></button>
    )
    return (
      <span className="ui-am" ref={anchor} onClick={stop} onKeyDown={stop}>
        <Drawer.Root open={open} onOpenChange={o => { if (o) setSub(null); setOpen(o) }}>
          <Drawer.Trigger asChild>{children}</Drawer.Trigger>
          <Drawer.Portal container={host}>
            <Drawer.Overlay className="ui-scrim" />
            <Drawer.Content className="ui-sheet" aria-describedby={undefined}>
              <div className="ui-sheet-grip" aria-hidden />
              <div className="ui-sheet-h">
                {sub && <button type="button" className="ui-sheet-x" onClick={() => setSub(null)} aria-label="Natrag"><ChevronLeft size={18} /></button>}
                <Drawer.Title className="ui-sheet-t">{sub ? sub.label : title}</Drawer.Title>
                <Drawer.Close className="ui-sheet-x" aria-label="Zatvori"><X size={18} /></Drawer.Close>
              </div>
              <div className="ui-sheet-l">
                {sub ? sub.items.map(row) : list.map((i, n) => (
                  i === 'sep' ? <div key={`sep${n}`} className="ui-sep" />
                    : isGroup(i) ? <button key={i.label} type="button" className="ui-sheet-i" onClick={() => setSub(i)}>{i.icon}<span>{i.label}</span><ChevronRight size={16} className="ui-sheet-c" /></button>
                      : row(i)
                ))}
              </div>
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      </span>
    )
  }

  const item = (a: Action) => (
    <DropdownMenu.Item key={a.label} className={'ui-item' + (a.danger ? ' danger' : '')} onSelect={a.onSelect}>{a.icon} {a.label}</DropdownMenu.Item>
  )
  return (
    <span className="ui-am" ref={anchor} onClick={stop} onKeyDown={stop}>
      <DropdownMenu.Root open={open} onOpenChange={setOpen} modal={false}>
        <DropdownMenu.Trigger asChild>{children}</DropdownMenu.Trigger>
        <DropdownMenu.Portal container={host ?? undefined}>
          <DropdownMenu.Content className="ui-menu" side="bottom" align="end" sideOffset={6} collisionPadding={12} style={{ minWidth, padding: '6px 0' }}>
            {list.map((i, n) => (
              i === 'sep' ? <DropdownMenu.Separator key={`sep${n}`} className="ui-sep" />
                : isGroup(i) ? (
                  <DropdownMenu.Sub key={i.label}>
                    <DropdownMenu.SubTrigger className="ui-item">{i.icon} {i.label}<ChevronRight size={13} style={{ marginLeft: 'auto' }} /></DropdownMenu.SubTrigger>
                    <DropdownMenu.Portal container={host ?? undefined}>
                      <DropdownMenu.SubContent className="ui-menu" sideOffset={4} collisionPadding={12} style={{ minWidth: 150, padding: '6px 0' }}>{i.items.map(item)}</DropdownMenu.SubContent>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Sub>
                ) : item(i)
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </span>
  )
}
