import Link from 'next/link'
import { connection } from 'next/server'
import { Suspense } from 'react'
import { isDemo } from '@/lib/data'
import { isAuthConfigured } from '@/lib/supabase/server'
import { getTenantOrNull } from '@/lib/tenant'

/**
 * Kontomenyn: inloggad mejl, organisationen, Team och Logga ut. Serverkomponent,
 * så den läggs i layouten och skickas in i menyn som en prop (som badge).
 * Visar ingenting utan inloggning.
 */
export function AccountMenu() {
  return (
    <Suspense fallback={null}>
      <AccountMenuInner />
    </Suspense>
  )
}

async function AccountMenuInner() {
  await connection()
  const account = isDemo()
    ? { email: 'exempel@callmine.se', org: 'Nordvox', demo: true }
    : isAuthConfigured()
      ? await getTenantOrNull().then((t) => (t ? { email: t.user.email ?? '', org: t.org.name, demo: false } : null))
      : null
  if (!account) return null

  return (
    <details className="group relative">
      <summary
        className="flex size-8 cursor-pointer list-none items-center justify-center rounded-full bg-chip text-[11.5px] text-ink [&::-webkit-details-marker]:hidden"
        aria-label={`Konto: ${account.email}`}
      >
        {(account.email[0] ?? '?').toUpperCase()}
      </summary>
      <div className="card absolute right-0 z-50 mt-2 w-64 p-2 text-[13.5px]">
        <div className="px-3 pt-2 pb-3">
          <p className="micro">{account.org}</p>
          <p className="mt-1 truncate text-muted">{account.email}</p>
        </div>
        <Link href="/team" className="block rounded-lg px-3 py-2 hover:bg-chip">
          Team
        </Link>
        {account.demo ? (
          <span className="block px-3 py-2 text-faint">Logga ut</span>
        ) : (
          <form action="/auth/logga-ut" method="post">
            <button className="block w-full rounded-lg px-3 py-2 text-left hover:bg-chip">Logga ut</button>
          </form>
        )}
      </div>
    </details>
  )
}
