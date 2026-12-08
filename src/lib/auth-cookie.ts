/** Ima li uopće smisla dizati Supabase u pregledniku? @supabase/ssr drži sesiju u
 *  `sb-<ref>-auth-token` cookieju (može biti razlomljen na .0/.1), koji je
 *  čitljiv iz JS-a. Nema cookieja → korisnik sigurno nije prijavljen. */
export function hasAuthCookie() {
  if (typeof document === 'undefined') return false
  return document.cookie.split('; ').some(c => c.startsWith('sb-') && c.includes('auth-token'))
}
