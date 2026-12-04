import type { Metadata } from 'next'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { Fx } from '@/components/fx'
import { Nav } from '@/components/nav'
import { Nova } from '@/components/nova'
import { listCalls } from '@/lib/data'
import { toNovaLeads } from '@/lib/nova/data'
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
        <Fx />
        <Nav
          badge={
            <Suspense>
              <DemoBadge />
            </Suspense>
          }
        />
        <Nova />
        <Suspense>
          <NovaData />
        </Suspense>
        <main className="mx-auto mt-8 max-w-[1200px] px-4 pb-24 sm:px-6">{children}</main>
      </body>
    </html>
  )
}

/** Märkning när appen visar exempeldata. Läses vid anropet, inte vid bygget. */
async function DemoBadge() {
  await connection()
  return isDemo() ? <span className="hidden text-xs text-faint sm:inline">Exempeldata</span> : null
}

/** I exempelläget får Nova leadsen i sidan, så att hon kan svara även utan server. */
async function NovaData() {
  await connection()
  if (!isDemo()) return null
  const leads = toNovaLeads(await listCalls())
  return <script id="nova-data" type="application/json" dangerouslySetInnerHTML={{ __html: JSON.stringify(leads).replace(/</g, '\\u003c') }} />
}
