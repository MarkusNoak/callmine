import { connection } from 'next/server'
import { CopyButton } from '@/components/ui/copy-button'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { Pill } from '@/components/ui/tag'
import { appOrigin } from '@/lib/auth'
import { isDemo, isReady } from '@/lib/data'
import { getTenant } from '@/lib/tenant'
import { removeMember, revokeInvite } from './actions'
import { InviteForm } from './invite-form'

export const metadata = { title: 'Team · Callmine' }

type Member = { user_id: string; email: string | null; role: 'admin' | 'member'; created_at: string }
type PendingInvite = { id: string; email: string; role: 'admin' | 'member'; expires_at: string }

const ROLE = { admin: 'Administratör', member: 'Medlem' } as const

const DEMO_MEMBERS: Member[] = [
  { user_id: 'demo-1', email: 'elin.berg@nordvox.se', role: 'admin', created_at: '2026-09-01T08:00:00Z' },
  { user_id: 'demo-2', email: 'jonas.ek@nordvox.se', role: 'member', created_at: '2026-09-03T08:00:00Z' },
  { user_id: 'demo-3', email: 'sara.lind@nordvox.se', role: 'member', created_at: '2026-10-12T08:00:00Z' },
]
const DEMO_INVITES: PendingInvite[] = [
  { id: 'demo-invite', email: 'ali.nasser@nordvox.se', role: 'member', expires_at: '2026-12-31T08:00:00Z' },
]

const date = (iso: string) => new Date(iso).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', timeZone: 'Europe/Stockholm' })

async function loadTeam() {
  if (isDemo()) {
    return { orgName: 'Nordvox', isAdmin: true, selfId: 'demo-1', members: DEMO_MEMBERS, invites: DEMO_INVITES, webhook: null }
  }
  const t = await getTenant()
  const isAdmin = t.org.role === 'admin'
  const [{ data: members }, invites, secret] = await Promise.all([
    t.db.from('memberships').select('user_id, email, role, created_at').eq('org_id', t.org.id).order('created_at'),
    isAdmin
      ? t.db.from('invites').select('id, email, role, expires_at').eq('org_id', t.org.id).is('accepted_at', null).order('created_at', { ascending: false })
      : null,
    isAdmin ? t.db.from('org_secrets').select('telephony_key').eq('org_id', t.org.id).maybeSingle() : null,
  ])
  const key = secret?.data?.telephony_key as string | undefined
  return {
    orgName: t.org.name,
    isAdmin,
    selfId: t.user.id,
    members: (members ?? []) as Member[],
    invites: (invites?.data ?? []) as PendingInvite[],
    webhook: key ? `${await appOrigin()}/api/telephony/generic?org=${t.org.id}&key=${key}` : null,
  }
}

export default async function TeamPage() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const demo = isDemo()
  const team = await loadTeam()

  return (
    <div>
      <PageHead
        eyebrow="Team"
        title={team.orgName}
        lede="Alla i teamet ser samma samtal, leads och agenter. Administratörer bjuder in och tar bort kollegor."
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-6">
          <h2 className="text-[18px] tracking-[-0.02em]">Medlemmar</h2>
          <ul className="mt-3">
            {team.members.map((m) => (
              <li key={m.user_id} className="flex items-center justify-between gap-3 border-t border-line py-3.5 text-[13.5px] first:border-t-0">
                <span className="min-w-0">
                  <span className="block truncate">
                    {m.email ?? 'Okänd mejl'}
                    {m.user_id === team.selfId && <span className="text-muted"> (du)</span>}
                  </span>
                  <span className="block text-xs text-muted">Med sedan {date(m.created_at)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <Pill tone={m.role === 'admin' ? 'accent' : 'muted'}>{ROLE[m.role]}</Pill>
                  {team.isAdmin && m.user_id !== team.selfId && (
                    <form action={removeMember}>
                      <input type="hidden" name="userId" value={m.user_id} />
                      <button className="btn btn-ghost" disabled={demo}>
                        Ta bort
                      </button>
                    </form>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {team.isAdmin && (
          <section className="card p-6">
            <h2 className="text-[18px] tracking-[-0.02em]">Väntande inbjudningar</h2>
            {team.invites.length ? (
              <ul className="mt-3">
                {team.invites.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 border-t border-line py-3.5 text-[13.5px] first:border-t-0">
                    <span className="min-w-0">
                      <span className="block truncate">{i.email}</span>
                      <span className="block text-xs text-muted">
                        {ROLE[i.role]}, gäller till {date(i.expires_at)}
                      </span>
                    </span>
                    <form action={revokeInvite}>
                      <input type="hidden" name="id" value={i.id} />
                      <button className="btn btn-ghost" disabled={demo}>
                        Dra tillbaka
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[13px] text-muted">Inga väntande inbjudningar.</p>
            )}
          </section>
        )}
      </div>

      {team.isAdmin && (
        <section className="card mt-6 p-6">
          <h2 className="text-[18px] tracking-[-0.02em]">Bjud in en kollega</h2>
          <p className="mt-2 mb-4 text-[13px] text-muted">
            {demo ? 'Exempelläget skickar inga inbjudningar.' : 'Kollegan får en länk och loggar in med sin mejl. Länken gäller i sju dagar.'}
          </p>
          <InviteForm locked={demo} />
        </section>
      )}

      {team.webhook && (
        <section className="card mt-6 p-6">
          <h2 className="text-[18px] tracking-[-0.02em]">Telefoniwebhook</h2>
          <p className="mt-2 mb-4 text-[13px] text-muted">
            Adressen som växeln eller Zapier skickar avslutade samtal till. Den innehåller teamets nyckel, så dela den
            bara med den som kopplar telefonin. För en viss operatör, byt generic mot telness, 46elks eller twilio.
          </p>
          <div className="flex items-center gap-2">
            <input readOnly value={team.webhook} className="field flex-1 font-mono text-[12px]" />
            <CopyButton text={team.webhook} className="btn btn-ghost" />
          </div>
        </section>
      )}
    </div>
  )
}
