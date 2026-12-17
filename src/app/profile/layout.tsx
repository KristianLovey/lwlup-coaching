import { UiHosts } from '@/components/ui/ui-hosts'
import { privatePageMetadata } from '@/lib/page-metadata'
import '../training/training.css'

export const metadata = privatePageMetadata('Moj profil')

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  // isti panel kao /training (globals.css .lwl-panel + klase .tp-* iz training.css)
  return <div className="lwl-panel">{children}<UiHosts /></div>
}
