'use client'
import { useEffect, useState } from 'react'
import ErrorScreen from '@/app/components/site/ErrorScreen'
import './globals.css'

// Zamjenjuje root layout, zato sam postavlja <html> i globalne stilove.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  // Fontove ne može učitati sam (next/font ovdje ruši build), pa zadrži klase koje je
  // postavio layout. Ako ih nema, --fd i --fm padaju na sistemski font.
  const [fonts] = useState(() => (typeof document === 'undefined' ? '' : document.documentElement.className))
  useEffect(() => { console.error('[Global Error]', error) }, [error])
  return (
    <html lang="hr" className={fonts} suppressHydrationWarning>
      <body>
        <title>Greška | LWL UP</title>
        <ErrorScreen digest={error.digest} />
      </body>
    </html>
  )
}
