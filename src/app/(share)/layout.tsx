import type { Metadata } from 'next'
import Link from 'next/link'
import { Mark } from '@/components/ui/mark'

// Delade rapporter är till för den som fått länken, inte för sökmotorer.
export const metadata: Metadata = { robots: { index: false, follow: false } }

/** Delade, läsbara sidor utan inloggning: ingen appmeny, ingen Nova. */
export default function ShareLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="audit-share-head border-b border-line/60">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/start" className="flex items-center gap-2.5 text-[15px] tracking-[-0.02em]">
            <Mark className="size-5" />
            Callmine
          </Link>
          <span className="meta">Delad rapport, bara för läsning</span>
        </div>
      </header>
      <main className="mx-auto mt-8 max-w-[1200px] px-4 pb-24 sm:px-6">{children}</main>
    </>
  )
}
