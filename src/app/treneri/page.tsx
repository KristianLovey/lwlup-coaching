import TreneriClient from './TreneriClient'
import { loadCoachStats } from '@/lib/public-data'

export const revalidate = 3600

export default async function TreneriPage() {
  return <TreneriClient stats={await loadCoachStats()} />
}
