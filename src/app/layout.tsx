import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { Nav } from '@/components/nav'
import { isDemo } from '@/lib/data'
import './globals.css'

export const metadata: Metadata = {
  title: 'Callmine',
  description: 'Hitta affärerna i samtalen som redan är ringda.',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="sv" className="antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Geist+Mono:wght@400&display=swap"
        />
      </head>
      <body className="font-sans">
        <div className="mx-auto max-w-[1240px] px-4 pt-3 pb-16 sm:px-6">
          <Nav
            badge={
              <Suspense>
                <DemoBadge />
              </Suspense>
            }
          />
          <main className="mt-6">{children}</main>
        </div>
      </body>
    </html>
  )
}

/** Märkning när appen visar exempeldata. Läses vid anropet, inte vid bygget. */
async function DemoBadge() {
  await connection()
  return isDemo() ? <span className="hidden text-xs text-faint sm:inline">Exempeldata</span> : null
}
