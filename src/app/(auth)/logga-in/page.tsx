import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { safeNext } from '@/lib/auth'
import { isDemo } from '@/lib/data'
import { isAuthConfigured } from '@/lib/supabase/server'
import { getSession } from '@/lib/tenant'
import { AuthUnavailable } from '../auth-note'
import { LoginForm } from './login-form'

export const metadata = { title: 'Logga in · Callmine' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection()
  if (isDemo() || !isAuthConfigured()) return <AuthUnavailable demo={isDemo()} />

  const params = await searchParams
  const next = safeNext(params.next)
  const session = await getSession()
  if (session?.user) redirect(next)

  return (
    <div className="card p-7">
      <h1 className="text-[22px] tracking-[-0.02em]">Logga in</h1>
      <p className="mt-2 mb-6 text-[13.5px] leading-relaxed text-muted">
        Skriv din mejl så skickar vi en länk. Inget lösenord behövs.
      </p>
      {params.fel && <p className="mb-4 text-[13px] text-bad">Länken fungerade inte eller har gått ut. Be om en ny.</p>}
      <LoginForm next={next} />
    </div>
  )
}
