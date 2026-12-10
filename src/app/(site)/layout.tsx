import Link from 'next/link'
import { Mark } from '@/components/ui/mark'

/** Den publika sajten: egen enkel meny, ingen app-navigering och ingen Nova. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site">
      <header className="sticky top-0 z-20 border-b border-line/60 bg-paper/70 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/start" className="flex items-center gap-2.5 text-[17px] tracking-[-0.02em]">
            <Mark className="size-6" />
            Callmine
          </Link>
          <nav className="hidden items-center gap-6 text-[13.5px] text-muted sm:flex">
            <Link href="/start#sa-funkar-det" className="hover:text-ink">
              Så funkar det
            </Link>
            <Link href="/start#raknare" className="hover:text-ink">
              Räkna på er
            </Link>
            <Link href="/demo" className="hover:text-ink">
              Se demo
            </Link>
            <Link href="/priser" className="hover:text-ink">
              Priser
            </Link>
          </nav>
          <Link href="/start#boka" className="btn">
            Boka revision
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 pb-24 sm:px-6">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-8 text-[12.5px] text-faint sm:px-6">
          <span className="flex items-center gap-2">
            <Mark className="size-4" /> Callmine. Affärerna som redan finns i era samtal.
          </span>
          <span className="flex gap-5">
            <Link href="/priser" className="hover:text-ink">
              Priser
            </Link>
            <Link href="/demo" className="hover:text-ink">
              Demo
            </Link>
            <span>Data lagras inom EU</span>
          </span>
        </div>
      </footer>
    </div>
  )
}
