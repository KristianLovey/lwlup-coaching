import type { Metadata, Viewport } from 'next'
import { Oswald, Inter, JetBrains_Mono, Archivo } from 'next/font/google'
import localFont from 'next/font/local'
import './globals.css'
import { LanguageProvider } from '@/context/LanguageContext'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { CapacitorDetect } from '@/app/components/CapacitorDetect'
import { SITE_URL, HOME_TITLE, HOME_DESCRIPTION, socialMetadata, SITE_JSON_LD, jsonLd } from '@/lib/page-metadata'
import { PERF_BOOT_SCRIPT } from '@/lib/perf-mode'

// npr. https://xxxx.supabase.co — bez putanje, za preconnect
const SUPABASE_ORIGIN = (() => { try { return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').origin } catch { return null } })()

// Naslovi — uski, visoki sportski sans (varijabilni font: cijeli raspon 200–700)
const oswald = Oswald({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-os',
})

// Tekst, tablice i brojke — neutralan i čitljiv na ekranu
const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-in',
})

// Hrvatska slova (č ć đ š ž) u zasebnim malim datotekama. Googleov "latin-ext" ima ih zajedno sa
// stotinama drugih (107 KB za oba fonta), a naslov se konačno iscrta tek kad on stigne.
// Izdvojeno iz istih fontova (pyftsubset); u --fm i --fd stoje ispred Intera i Oswalda (globals.css),
// pa se latin-ext preuzme samo ako se pojavi neko drugo slovo (npr. ő, ł).
const interHr = localFont({
  src: './fonts/inter-hr.woff2',
  weight: '100 900',
  display: 'swap',
  adjustFontFallback: false,
  variable: '--font-in-hr',
  declarations: [{ prop: 'unicode-range', value: 'U+0106-0107, U+010C-010D, U+0110-0111, U+0160-0161, U+017D-017E' }],
})
const oswaldHr = localFont({
  src: './fonts/oswald-hr.woff2',
  weight: '200 700',
  display: 'swap',
  adjustFontFallback: false,
  variable: '--font-os-hr',
  declarations: [{ prop: 'unicode-range', value: 'U+0106-0107, U+010C-010D, U+0110-0111, U+0160-0161, U+017D-017E' }],
})

// Tekst i podaci u admin i trening panelu (globals.css: --fb, .lwl-panel; admin-os.css: --font-body).
// Archivo (Omnibus-Type): čvrst groteskni font, visoka x-visina za male veličine, tablične brojke (tnum),
// sva hrvatska slova; varijabilan (jedna datoteka za sve debljine). Javne stranice ostaju na Interu,
// pa bez preloada.
const archivo = Archivo({
  subsets: ['latin', 'latin-ext'],
  preload: false,
  display: 'swap',
  variable: '--font-ar',
})

// Mono — used by the admin "OS" design for labels / tabular numbers
const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: 'variable',
  preload: false,
  display: 'swap',
  variable: '--font-jb',
})

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

// Canonical NIJE ovdje: root layout ga prenosi na svaku rutu koja ne postavi svoj,
// pa bi nova stranica bez metadata tiho pokazivala na naslovnicu. Naslovnica ga
// postavlja u app/page.tsx, javne rute kroz publicPageMetadata().
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: HOME_TITLE,
    template: '%s | LWL UP Powerlifting Zagreb',
  },
  description: HOME_DESCRIPTION,
  icons: {
    // kvadratni znak na crnoj pozadini (Google traži kvadrat, višekratnik od 48 px)
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
  },
  ...socialMetadata(HOME_TITLE, HOME_DESCRIPTION),
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // data-scroll-behavior: Next privremeno gasi glatko skrolanje (globals.css) dok mijenja stranicu
    // suppressHydrationWarning: data-perf postavlja skripta ispod prije Reacta
    <html lang="hr" data-scroll-behavior="smooth" suppressHydrationWarning className={`${oswald.variable} ${inter.variable} ${jetbrainsMono.variable} ${archivo.variable} ${interHr.variable} ${oswaldHr.variable}`}>
      <head>
        {/* način za slabije uređaje — mora prije prvog iscrtavanja, inače animacije bljesnu */}
        <script dangerouslySetInnerHTML={{ __html: PERF_BOOT_SCRIPT }} />
        {/* preconnect: uspostavi DNS+TCP+TLS prema Supabaseu prije prvog API poziva.
            Adresa iz iste varijable koju koristi klijent — prije je bila upisana ručno
            i pokazivala na stari projekt, pa se zagrijavala kriva veza. */}
        {SUPABASE_ORIGIN && <link rel="preconnect" href={SUPABASE_ORIGIN} crossOrigin="anonymous" />}
        {SUPABASE_ORIGIN && <link rel="dns-prefetch" href={SUPABASE_ORIGIN} />}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(SITE_JSON_LD) }} />
      </head>
      {/* suppressHydrationWarning: ekstenzije preglednika (npr. Grammarly) dodaju atribute na <body>
          prije Reacta (data-gr-ext-installed…); vrijedi samo za atribute samog bodyja, ne za djecu */}
      <body suppressHydrationWarning>
        <CapacitorDetect />
        <LanguageProvider>
          <ErrorBoundary label="App">{children}</ErrorBoundary>
        </LanguageProvider>
      </body>
    </html>
  )
}
