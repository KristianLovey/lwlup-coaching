import TeamClient from './TeamClient'
import { loadTeam } from '@/lib/public-data'

// Statična stranica s podacima; osvježava se nakon OPL synca i uređivanja (revalidatePath)
export const revalidate = 3600

export default async function TeamPage() {
  return <TeamClient initial={await loadTeam()} />
}
