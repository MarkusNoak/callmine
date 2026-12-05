import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { isDemo } from '@/lib/data'
import { isAuthConfigured } from '@/lib/supabase/server'
import { getSession } from '@/lib/tenant'
import { AuthUnavailable } from '../auth-note'
import { CreateOrgForm } from './create-form'

export const metadata = { title: 'Skapa konto · Callmine' }

/** Första inloggningen utan organisation: skapa företagets konto. */
export default async function CreateOrgPage() {
  await connection()
  if (isDemo() || !isAuthConfigured()) return <AuthUnavailable demo={isDemo()} />

  const session = await getSession()
  if (!session?.user) redirect('/logga-in?next=/skapa-konto')
  if (session.orgs.length) redirect('/')

  return (
    <div className="card p-7">
      <h1 className="text-[22px] tracking-[-0.02em]">Skapa företagets konto</h1>
      <p className="mt-2 mb-6 text-[13.5px] leading-relaxed text-muted">
        Inloggad som {session.user.email}. Du blir administratör och kan bjuda in teamet efteråt. Har du fått en
        inbjudan, öppna länken i den i stället.
      </p>
      <CreateOrgForm />
    </div>
  )
}
