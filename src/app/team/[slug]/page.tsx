import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { loadTeam } from '@/lib/public-data'
import { loadLifter } from '@/lib/lifter'
import { lifterSlug } from '@/lib/team-member'
import { publicPageMetadata } from '@/lib/page-metadata'
import LifterClient from './LifterClient'

// Kao /team: statično s podacima, osvježava se nakon OPL synca i uređivanja tima (revalidatePath)
export const revalidate = 3600

type Props = { params: Promise<{ slug: string }> }

// metadata i stranica trebaju iste podatke
const getLifter = cache(loadLifter)

export async function generateStaticParams() {
  return (await loadTeam()).map(m => ({ slug: lifterSlug(m.name) }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const p = await getLifter(slug)
  if (!p) return {}
  const { member, best } = p
  const nums = best.total.kg > 0
    ? ` Najbolji total ${String(best.total.kg).replace('.', ',')} kg, svi nastupi, pokušaji i graf progresa.`
    : ''
  return publicPageMetadata(member.name, `${member.name}, powerlifting natjecatelj kluba LWL UP${member.category ? ` (${member.category})` : ''}.${nums}`, `/team/${slug}`)
}

export default async function LifterPage({ params }: Props) {
  const profile = await getLifter((await params).slug)
  if (!profile) notFound()
  return <LifterClient profile={profile} />
}
