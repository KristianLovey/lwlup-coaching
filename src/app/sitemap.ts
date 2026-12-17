import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/page-metadata'
import { loadTeam } from '@/lib/public-data'
import { lifterSlug } from '@/lib/team-member'

// Samo javne rute, plus profil svakog aktivnog liftera iz baze.
const PUBLIC_ROUTES = ['', '/team', '/competitions', '/records', '/treneri', '/survey', '/pravila']

export const revalidate = 86400

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lifters = (await loadTeam()).map(m => `/team/${lifterSlug(m.name)}`)
  return [...PUBLIC_ROUTES, ...lifters].map(path => ({
    url: `${SITE_URL}${path}`,
  }))
}
