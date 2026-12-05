import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { createAdminClient } from '@/lib/supabase/admin'
import { createUserClient, isAuthConfigured } from '@/lib/supabase/server'

/**
 * Vilken organisation (kundbolag) ett anrop gäller.
 *
 * Sidor och API-anrop från appen använder den inloggade användarens klient,
 * som går genom RLS, och filtrerar dessutom på org_id. Webhookar och
 * schemalagda körningar har ingen användare: de bestämmer organisationen själva
 * och använder orgScope(), som går förbi RLS och därför alltid filtrerar på org_id.
 */

export type Role = 'admin' | 'member'

export interface Org {
  id: string
  name: string
  plan: string | null
  role: Role
}

export interface Tenant {
  user: { id: string; email: string | null }
  org: Org
  orgs: Org[]
  db: SupabaseClient
}

/** Databasklient och organisation. Allt som läser eller skriver kunddata tar emot en sådan. */
export interface Scope {
  db: SupabaseClient
  orgId: string
}

/** Vald organisation för den som är medlem i flera. */
export const ORG_COOKIE = 'callmine-org'

type OrgRow = { role: Role; orgs: { id: string; name: string; plan: string | null } | null }

/** Sessionen och användarens organisationer, en gång per anrop. */
export const getSession = cache(async () => {
  if (!isAuthConfigured()) return null
  const db = await createUserClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return { db, user: null, orgs: [] as Org[] }
  const { data } = await db
    .from('memberships')
    .select('role, created_at, orgs ( id, name, plan )')
    .eq('user_id', user.id)
    .order('created_at')
  const orgs = ((data ?? []) as unknown as OrgRow[]).flatMap((r) => (r.orgs ? [{ ...r.orgs, role: r.role }] : []))
  return { db, user: { id: user.id, email: user.email ?? null }, orgs }
})

/** Den inloggade användarens organisation, eller null utan inloggning eller medlemskap. */
export const getTenantOrNull = cache(async (): Promise<Tenant | null> => {
  const s = await getSession()
  if (!s?.user || !s.orgs.length) return null
  const wanted = (await cookies()).get(ORG_COOKIE)?.value
  const org = s.orgs.find((o) => o.id === wanted) ?? s.orgs[0]
  return { user: s.user, org, orgs: s.orgs, db: s.db }
})

/** Som getTenantOrNull, men skickar till inloggningen eller till att skapa ett konto. */
export async function getTenant(): Promise<Tenant> {
  const s = await getSession()
  if (!s) {
    throw new Error('Inloggningen är inte konfigurerad: NEXT_PUBLIC_SUPABASE_URL och NEXT_PUBLIC_SUPABASE_ANON_KEY behövs.')
  }
  if (!s.user) redirect('/logga-in')
  const tenant = await getTenantOrNull()
  if (!tenant) redirect('/skapa-konto')
  return tenant
}

/** Den aktuella användarens organisation. Skickar till /logga-in om ingen är inloggad. */
export async function getOrg(): Promise<Org> {
  return (await getTenant()).org
}

/** Användarens klient (RLS) och organisation. */
export async function userScope(): Promise<Scope> {
  const t = await getTenant()
  return { db: t.db, orgId: t.org.id }
}

/** Serverklienten för en känd organisation, för webhookar och schemaläggaren. */
export function orgScope(orgId: string): Scope {
  return { db: createAdminClient(), orgId }
}

/** Alla organisationer, för schemalagda körningar. */
export async function listOrgIds(): Promise<string[]> {
  const { data, error } = await createAdminClient().from('orgs').select('id').order('created_at')
  if (error) throw new Error(`Kunde inte läsa organisationerna: ${error.message}`)
  return (data ?? []).map((r) => r.id as string)
}

/**
 * Integrationerna som ställs in med miljövariabler (Slack, CRM, Google,
 * operatörens konto, rapportmejlet) är ett konto var, så de tillhör en enda
 * organisation: PRIMARY_ORG_ID. Andra organisationer får inte sina leads
 * skickade dit.
 */
export function ownsEnvIntegrations(orgId: string) {
  const primary = process.env.PRIMARY_ORG_ID?.trim()
  return Boolean(primary) && primary === orgId
}

/** För API-anrop från appen: organisationen, eller null utan inloggning eller medlemskap. */
export async function apiScope(): Promise<Scope | null> {
  const t = await getTenantOrNull()
  return t ? { db: t.db, orgId: t.org.id } : null
}

export const unauthorized = () => Response.json({ error: 'Logga in först' }, { status: 401 })

/** Kommer ihåg vald organisation. Bara i serveråtgärder och route handlers. */
export async function rememberOrg(orgId: string) {
  ;(await cookies()).set(ORG_COOKIE, orgId, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 365,
  })
}
