'use server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { PUBLIC_PATHS } from '@/lib/public-data'

/**
 * Nakon što admin na /team uredi, doda ili sakrije člana: javne stranice su
 * keširane (ISR), pa ih treba odmah osvježiti. Server action je javno dostupan,
 * zato provjerava sesiju i ulogu prije revalidacije.
 */
export async function refreshPublicPages(): Promise<{ ok: boolean }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false }
  const { data: prof } = await supabase.from('lifters').select('role').eq('id', user.id).single()
  if (prof?.role !== 'admin') return { ok: false }
  for (const p of PUBLIC_PATHS) revalidatePath(p)
  revalidatePath('/team/[slug]', 'page')
  return { ok: true }
}
