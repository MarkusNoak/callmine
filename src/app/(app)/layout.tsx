import { connection } from 'next/server'
import { Suspense } from 'react'
import { Nav } from '@/components/nav'
import { Nova } from '@/components/nova'
import { CommandPalette } from '@/components/command-palette'
import { CelebrateMount } from '@/components/celebrate-mount'
import { AccountMenu } from '@/components/account-menu'
import { isDemo, listCalls } from '@/lib/data'
import { toNovaLeads } from '@/lib/nova/data'

/** Appens ram: menyn, Nova och sidans innehåll. Den publika sajten har en egen. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Nav
        account={<AccountMenu />}
        badge={
          <Suspense>
            <DemoBadge />
          </Suspense>
        }
      />
      <Nova />
      <CommandPalette />
      <CelebrateMount />
      <Suspense>
        <NovaData />
      </Suspense>
      <main className="mx-auto mt-8 max-w-[1200px] px-4 pb-24 sm:px-6">{children}</main>
    </>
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
