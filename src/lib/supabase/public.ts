import { createClient } from '@supabase/supabase-js'

/**
 * Anonimni klijent bez cookieja, za javne podatke koje server dohvaća pri
 * renderiranju (tim, rekordi, natjecanja, treneri). Bez cookieja stranica može
 * ostati statična i keširana (ISR); serverski klijent iz ./server čita cookieje
 * i time svaki zahtjev čini dinamičnim. Isti anon ključ i iste RLS politike kao
 * dosadašnji upiti iz preglednika.
 */
export function createPublicClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
