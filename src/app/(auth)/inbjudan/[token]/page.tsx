import Link from 'next/link'
import { connection } from 'next/server'
import { isDemo } from '@/lib/data'
import { createAdminClient, isSupabaseConfigured } from '@/lib/supabase/admin'
import { isAuthConfigured } from '@/lib/supabase/server'
import { getSession } from '@/lib/tenant'
import { AuthUnavailable } from '../../auth-note'
import { AcceptForm } from './accept-form'

export const metadata = { title: 'Inbjudan · Callmine' }

const TOKEN = /^[0-9a-f]{64}$/

type Invite = { email: string; expires_at: string; accepted_at: string | null; orgs: { name: string } | null }
type FoundInvite = Invite & { expired: boolean }

/** Inbjudan läses med serverklienten, eftersom den inbjudna ännu inte är medlem. */
async function findInvite(token: string): Promise<FoundInvite | null> {
  if (!TOKEN.test(token) || !isSupabaseConfigured()) return null
  const { data } = await createAdminClient()
    .from('invites')
    .select('email, expires_at, accepted_at, orgs ( name )')
    .eq('token', token)
    .maybeSingle()
  const invite = data as unknown as Invite | null
  return invite ? { ...invite, expired: Date.parse(invite.expires_at) < Date.now() } : null
}

function Note({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card p-7">
      <h1 className="text-[22px] tracking-[-0.02em]">{title}</h1>
      {children}
    </div>
  )
}

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  await connection()
  if (isDemo() || !isAuthConfigured()) return <AuthUnavailable demo={isDemo()} />

  const { token } = await params
  const [invite, session] = await Promise.all([findInvite(token), getSession()])
  const self = `/inbjudan/${token}`

  if (!invite) {
    return (
      <Note title="Inbjudan finns inte">
        <p className="mt-2 text-[13.5px] text-muted">Länken är fel eller har tagits bort. Be den som bjöd in dig om en ny.</p>
      </Note>
    )
  }
  const orgName = invite.orgs?.name ?? 'teamet'
  if (invite.accepted_at) {
    return (
      <Note title="Inbjudan är redan använd">
        <Link href="/" className="btn mt-6">
          Till appen
        </Link>
      </Note>
    )
  }
  if (invite.expired) {
    return (
      <Note title="Inbjudan har gått ut">
        <p className="mt-2 text-[13.5px] text-muted">Be en administratör i {orgName} att skicka en ny.</p>
      </Note>
    )
  }

  const email = session?.user?.email?.toLowerCase()
  return (
    <Note title={`Gå med i ${orgName}`}>
      <p className="mt-2 mb-6 text-[13.5px] leading-relaxed text-muted">
        Inbjudan gäller {invite.email}.
        {!session?.user && ' Logga in med den adressen först.'}
        {session?.user && email !== invite.email.toLowerCase() && ` Du är inloggad som ${email}. Logga ut och logga in med rätt adress.`}
      </p>
      {!session?.user ? (
        <Link href={`/logga-in?next=${encodeURIComponent(self)}`} className="btn w-full">
          Logga in
        </Link>
      ) : email === invite.email.toLowerCase() ? (
        <AcceptForm token={token} orgName={orgName} />
      ) : (
        <form action="/auth/logga-ut" method="post">
          <input type="hidden" name="next" value={self} />
          <button className="btn btn-ghost w-full">Logga ut</button>
        </form>
      )}
    </Note>
  )
}
