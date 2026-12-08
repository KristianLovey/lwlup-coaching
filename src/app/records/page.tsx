import RecordsClient from './RecordsClient'
import { loadMemberNames } from '@/lib/public-data'

// Rekordi su u kodu; sa servera dolaze samo imena članova (oznaka "naš lifter")
export const revalidate = 3600

export default async function RecordsPage() {
  return <RecordsClient clubMembers={await loadMemberNames()} />
}
