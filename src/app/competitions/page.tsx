import CompetitionsClient from './CompetitionsClient'
import { loadCompetitions } from '@/lib/public-data'

// Statična stranica s podacima, osvježava se najkasnije svakih sat vremena
// (i odmah nakon OPL i HPLS synca, kroz revalidatePath u /api/cron/opl-sync i hpls-sync).
export const revalidate = 3600

export default async function CompetitionsPage() {
  return <CompetitionsClient initial={await loadCompetitions()} today={new Date().toISOString().slice(0, 10)} />
}
