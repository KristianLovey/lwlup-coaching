import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/page-metadata'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Samo API. Prijava i rute iza prijave (admin, trener, trening, profil, vježbe, 403)
      // NE smiju biti ovdje: imaju noindex (privatePageMetadata), a Google ga vidi samo ako
      // smije otvoriti stranicu. Blokirane u robots.txt završe u Search Consoleu kao
      // "Indeksirano iako je blokirano datotekom robots.txt" (link "Prijava" u navigaciji).
      disallow: ['/api/'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
