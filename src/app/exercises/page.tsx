'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import * as Dialog from '@radix-ui/react-dialog'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { Check, ChevronDown, ChevronRight, Play, Search, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { AppNav } from '../training/training-components'
import { useLanguage } from '@/context/LanguageContext'
import { PageError, PageSkeleton } from '@/components/PageError'

const supabase = createClient()

interface Exercise {
  id: string
  name: string
  category: string
  notes: string
  created_at: string
}

// Iste skupine služe i za filtre i za naslove na popisu. Duge skupine imaju izbornik kategorija.
const GROUPS = [
  { id: 'COMP',   title: 'ex.compLifts',  cats: ['Squat', 'Bench', 'Deadlift'] },
  { id: 'VAR',    title: 'ex.variations', cats: ['Squat Variation', 'Bench Variation', 'Deadlift Variation'] },
  { id: 'UPPER',  title: null, cats: ['Back Mid', 'Back Lats', 'Biceps Inner', 'Biceps Brachialis', 'Triceps Lateral', 'Triceps Medial', 'Delts Rear', 'Delts Side', 'Delts Front'] },
  { id: 'LOWER',  title: null, cats: ['Quads', 'Hamstring', 'Glute', 'Adductors'] },
  { id: 'REHAB',  title: null, cats: ['Knee Rehab'] },
  { id: 'CARDIO', title: null, cats: ['Cardio'] },
]
const KNOWN_CATS = GROUPS.flatMap(g => g.cats)

function ExCard({ ex, onClick }: { ex: Exercise; onClick: () => void }) {
  return (
    <button type="button" className="tp-card tp-xc" onClick={onClick}>
      <span className="tp-label">{ex.category}</span>
      <b>{ex.name}</b>
      {ex.notes && <small>{ex.notes}</small>}
      <ChevronRight size={16} />
    </button>
  )
}

function ExModal({ ex, onClose }: { ex: Exercise; onClose: () => void }) {
  const { t } = useLanguage()
  return (
    <Dialog.Root open onOpenChange={o => { if (!o) onClose() }}>
      <Dialog.Overlay className="tp-scrim">
        <Dialog.Content className="tp-modal" aria-describedby={undefined}>
          <div className="tp-modal-h">
            <div>
              <div className="tp-eyebrow"><span>{ex.category}</span></div>
              <Dialog.Title className="tp-h2">{ex.name}</Dialog.Title>
            </div>
            <Dialog.Close className="tp-icon" aria-label="Zatvori"><X size={16} /></Dialog.Close>
          </div>
          <div className="tp-modal-b tp-xd">
            <div className="tp-video">
              <Play size={22} />
              <span className="tp-label">{t('ex.video')}</span>
            </div>
            {ex.notes && (
              <section>
                <span className="tp-label">{t('ex.notes')}</span>
                <p>{ex.notes}</p>
              </section>
            )}
            <section>
              <span className="tp-label">{t('ex.keyPoints')}</span>
              <ul>
                {[t('ex.keyPoint1'), t('ex.keyPoint2'), t('ex.keyPoint3')].map(pt => <li key={pt}>{pt}</li>)}
              </ul>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Overlay>
    </Dialog.Root>
  )
}

export default function ExerciseLibraryPage() {
  const { t } = useLanguage()
  const router = useRouter()
  const [exercises, setExercises]     = useState<Exercise[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selected, setSelected]       = useState<Exercise | null>(null)
  const [ready, setReady]             = useState(false)
  const [fetchError, setFetchError]   = useState(false)
  const [group, setGroup]             = useState('ALL')
  const [subCat, setSubCat]           = useState<string | null>(null)
  const [navUser, setNavUser] = useState({ name: '', isAdmin: false, role: undefined as 'admin' | 'trener' | undefined, avatarIcon: '' })

  const loadExercises = () => {
    setFetchError(false)
    supabase.from('exercises').select('*').order('name').then(({ data, error }) => {
      if (error) setFetchError(true)
      else setExercises(data ?? [])
      setReady(true)
    })
  }

  useEffect(() => {
    loadExercises()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase.from('lifters').select('full_name, role, avatar_icon').eq('id', user.id).single()
        .then(({ data }) => {
          const r = data?.role as 'admin' | 'trener' | undefined
          setNavUser({ name: data?.full_name ?? '', isAdmin: r === 'admin' || r === 'trener', role: r, avatarIcon: data?.avatar_icon ?? 'barbell' })
        })
    })
  }, [])

  const label = (id: string) => id === 'ALL' ? t('ex.all') : id === 'VAR' ? t('ex.variations') : id
  const pick = (id: string, cat: string | null = null) => { setGroup(id); setSubCat(cat) }

  const activeCats = group === 'ALL' ? null : subCat ? [subCat] : GROUPS.find(g => g.id === group)?.cats ?? null
  const q = searchQuery.trim().toLowerCase()
  const filtered = exercises.filter(ex =>
    (!activeCats || activeCats.includes(ex.category)) && (!q || ex.name.toLowerCase().includes(q)))

  // Bez filtra: popis po skupinama, kao Hub. Vježbe iz nepoznatih kategorija idu na kraj da ne nestanu.
  const sections = activeCats
    ? [{ key: group, title: subCat ?? label(group), items: filtered }]
    : [
        ...GROUPS.map(g => ({ key: g.id, title: g.title ? t(g.title as Parameters<typeof t>[0]) : g.id, items: filtered.filter(ex => g.cats.includes(ex.category)) })),
        { key: 'OTHER', title: 'Ostalo', items: filtered.filter(ex => !KNOWN_CATS.includes(ex.category)) },
      ].filter(s => s.items.length > 0)

  return (
    <div className="tp">
      <div className="t-fx tp-grain" />
      <AppNav
        athleteName={navUser.name}
        isAdmin={navUser.isAdmin}
        role={navUser.role}
        onLogout={async () => { await supabase.auth.signOut(); router.push('/') }}
        avatarIcon={navUser.avatarIcon}
      />

      <main className="tp-wrap tp-wrap--page">
        <div className="tp-hero">
          <div className="tp-hero-l">
            <div className="tp-eyebrow"><b>Powerlifting</b>{ready && !fetchError && <><i /><span>{exercises.length} {t('ex.exercisesCount')}</span></>}</div>
            <h1 className="tp-name">{t('ex.title1')} <span className="tp-outline">{t('ex.title2')}</span></h1>
          </div>
        </div>

        <div className="tp-tools-bar">
          <div className="tp-search">
            <div>
              <Search size={16} className="tp-search-i" />
              <input type="text" aria-label={t('ex.search')} placeholder={t('ex.search')} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
              {searchQuery && <button type="button" className="tp-search-x" onClick={() => setSearchQuery('')} aria-label="Obriši pretragu"><X size={15} /></button>}
            </div>
          </div>
          <div className="tp-chips" role="group" aria-label="Skupine vježbi">
            <button type="button" className="tp-chip" aria-pressed={group === 'ALL'} onClick={() => pick('ALL')}>{t('ex.all')}</button>
            {GROUPS.map(g => g.cats.length <= 3 ? (
              <button key={g.id} type="button" className="tp-chip" aria-pressed={group === g.id} onClick={() => pick(g.id)}>{label(g.id)}</button>
            ) : (
              <DropdownMenu.Root key={g.id} modal={false}>
                <DropdownMenu.Trigger asChild>
                  <button type="button" className={'tp-chip' + (group === g.id ? ' on' : '')}>
                    {group === g.id && subCat ? subCat : label(g.id)}<ChevronDown size={13} />
                  </button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Content className="ui-menu" side="bottom" align="start" sideOffset={6} collisionPadding={12} style={{ minWidth: 210, padding: '6px 0' }}>
                  {[null, ...g.cats].map(cat => {
                    const on = group === g.id && subCat === cat
                    return (
                      <DropdownMenu.Item key={cat ?? 'all'} className="ui-item" onSelect={() => pick(g.id, cat)} style={on ? { color: '#fff' } : undefined}>
                        {cat ?? `${t('ex.all')} ${label(g.id)}`}{on && <Check size={14} style={{ marginLeft: 'auto' }} />}
                      </DropdownMenu.Item>
                    )
                  })}
                </DropdownMenu.Content>
              </DropdownMenu.Root>
            ))}
          </div>
        </div>

        {fetchError && <PageError message="Greška pri učitavanju vježbi. Provjeri konekciju i pokušaj ponovo." onRetry={loadExercises} />}
        {!ready && !fetchError && <PageSkeleton rows={6} />}

        {ready && !fetchError && filtered.length === 0 && (
          <div className="tp-empty">
            <p>{q ? `${t('ex.noResults')} "${searchQuery}"` : 'U ovoj skupini još nema vježbi.'}</p>
            <button type="button" className="tp-btn" onClick={() => { setSearchQuery(''); pick('ALL') }}>{t('ex.resetSearch')}</button>
          </div>
        )}

        {ready && !fetchError && sections.map(s => s.items.length > 0 && (
          <section key={s.key} className="tp-group">
            <div className="tp-group-h"><h2 className="tp-h2">{s.title}</h2><span>{s.items.length}</span></div>
            <div className="tp-xgrid">{s.items.map(ex => <ExCard key={ex.id} ex={ex} onClick={() => setSelected(ex)} />)}</div>
          </section>
        ))}
      </main>

      {selected && <ExModal ex={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}
