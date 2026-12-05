import 'server-only'
import { AGENTS } from '@/lib/agents/registry'
import { getAgentStates as readAgentStates } from '@/lib/agents/run'
import { loadAutomations } from '@/lib/automations/engine'
import { DEFAULT_AUTOMATIONS, type Automation } from '@/lib/automations/types'
import { DEMO_AUTOMATION_RUNS, DEMO_CALLS, DEMO_PROSPECTS, DEMO_RUNS } from '@/lib/demo'
import { idealProfile, referralProspects, type IdealProfile, type Prospect } from '@/lib/prospect/engine'
import { isSupabaseConfigured } from '@/lib/supabase/admin'
import { userScope, type Scope } from '@/lib/tenant'
import { stockholmDay } from '@/lib/utils'
import type { AgentId, AgentRun, Call, CallRow } from '@/types'

/** Exempeldata i stället för databasen, för visning utan nycklar. */
export const isDemo = () => process.env.DEMO_MODE === '1'

export const isReady = () => isDemo() || isSupabaseConfigured()

const LIST_COLUMNS =
  'id, created_at, file_name, storage_path, status, error, language, duration_seconds, analysis, score, is_lead, lead_status, source, external_id, seller_name, seller_email, customer_phone, deal_value, lead_status_changed_at, crm_ref'

/**
 * Alla läsningar gäller en organisation. Utan scope används den inloggade
 * användarens organisation och klient (RLS). Schemaläggaren skickar orgScope().
 */
const scoped = async (scope?: Scope) => scope ?? (await userScope())

export async function listCalls(scope?: Scope): Promise<CallRow[]> {
  if (isDemo()) return DEMO_CALLS
  const { db, orgId } = await scoped(scope)
  const { data, error } = await db
    .from('calls')
    .select(LIST_COLUMNS)
    .eq('org_id', orgId)
    .order('created_at', { ascending: false })
    .limit(1000)
  if (error) throw new Error(`Kunde inte läsa samtalen: ${error.message}`)
  return (data ?? []) as CallRow[]
}

export async function getCall(id: string, scope?: Scope): Promise<Call | null> {
  if (isDemo()) return DEMO_CALLS.find((c) => c.id === id) ?? null
  const { db, orgId } = await scoped(scope)
  const { data } = await db.from('calls').select('*').eq('org_id', orgId).eq('id', id).maybeSingle()
  return (data as Call | null) ?? null
}

export async function listAgentRuns(opts: { callId?: string; limit?: number } = {}, scope?: Scope): Promise<AgentRun[]> {
  const limit = opts.limit ?? 30
  if (isDemo()) {
    return DEMO_RUNS.filter((r) => !opts.callId || r.call_id === opts.callId).slice(0, limit)
  }
  const { db, orgId } = await scoped(scope)
  let query = db
    .from('agent_runs')
    .select('*')
    .eq('org_id', orgId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (opts.callId) query = query.eq('call_id', opts.callId)
  const { data, error } = await query
  if (error) throw new Error(`Kunde inte läsa agenternas aktivitet: ${error.message}`)
  return (data ?? []) as AgentRun[]
}

export async function getAgentStates(scope?: Scope): Promise<Record<AgentId, boolean>> {
  if (isDemo()) {
    return Object.fromEntries(AGENTS.map((a) => [a.id, a.ready && a.defaultEnabled])) as Record<AgentId, boolean>
  }
  return readAgentStates(await scoped(scope))
}

export const isOpen = (c: CallRow) =>
  c.status === 'done' && c.is_lead && (c.lead_status === 'new' || c.lead_status === 'contacted')

const isRisk = (c: CallRow) => c.analysis?.signals.some((s) => s.type === 'churn_risk') ?? false

/** Nyckeltalen på översikten, räknade på samtalslistan. */
export function revenueSummary(calls: CallRow[]) {
  const now = new Date()
  const day = stockholmDay(now)
  const month = day.slice(0, 7)
  const leads = calls.filter((c) => c.status === 'done' && c.is_lead)
  const value = (c: CallRow) => c.deal_value ?? 0

  const foundToday = leads.filter((c) => stockholmDay(c.created_at) === day && !isRisk(c))
  const open = leads.filter(isOpen)
  const won = leads.filter(
    (c) => c.lead_status === 'won' && stockholmDay(c.lead_status_changed_at ?? c.created_at).startsWith(month),
  )
  const latest = [...foundToday].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]

  return {
    foundToday: foundToday.reduce((s, c) => s + value(c), 0),
    latest: latest ? { value: value(latest), at: latest.created_at } : null,
    weighted: open
      .filter((c) => !isRisk(c))
      .reduce((s, c) => s + value(c) * ((c.score ?? 0) / 100), 0),
    openCount: open.length,
    toCall: leads.filter((c) => c.lead_status === 'new').length,
    wonMonth: won.reduce((s, c) => s + value(c), 0),
    wonCount: won.length,
    atRisk: open.filter(isRisk).reduce((s, c) => s + value(c), 0),
  }
}

/** Samtal med röstmått, för coachningen. Utan transkript, som är tungt. */
export async function listCallMetrics(scope?: Scope): Promise<Omit<Call, 'transcript'>[]> {
  if (isDemo()) return DEMO_CALLS
  const { db, orgId } = await scoped(scope)
  const { data, error } = await db
    .from('calls')
    .select(`${LIST_COLUMNS}, voice_metrics`)
    .eq('org_id', orgId)
    .eq('status', 'done')
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) throw new Error(`Kunde inte läsa samtalen: ${error.message}`)
  return (data ?? []) as Omit<Call, 'transcript'>[]
}

export interface AutomationRunRow {
  id: string
  created_at: string
  automation_id: string
  call_id: string | null
  summary: string
}

/** Automationerna, i exempelläget standarduppsättningen. */
export async function listAutomations(scope?: Scope): Promise<Automation[]> {
  if (isDemo()) return DEFAULT_AUTOMATIONS
  return loadAutomations(await scoped(scope))
}

export async function listAutomationRuns(limit = 30, scope?: Scope): Promise<AutomationRunRow[]> {
  if (isDemo()) return DEMO_AUTOMATION_RUNS
  const { db, orgId } = await scoped(scope)
  const { data } = await db.from('automation_runs').select('*').eq('org_id', orgId).order('created_at', { ascending: false }).limit(limit)
  return (data ?? []) as AutomationRunRow[]
}

/** Prospekten: tipsen ur samtalen plus det som sparats, där sparat läge går före. */
export async function listProspects(calls: CallRow[], scope?: Scope): Promise<{ profile: IdealProfile; prospects: Prospect[] }> {
  const profile = idealProfile(calls)
  const fromCalls = referralProspects(calls, profile)
  if (isDemo()) return { profile, prospects: [...fromCalls, ...DEMO_PROSPECTS] }
  const { db, orgId } = await scoped(scope)
  const { data } = await db.from('prospects').select('*').eq('org_id', orgId).eq('opted_out', false).order('created_at', { ascending: false })
  const saved = new Map(
    (data ?? []).map((r) => [
      r.id as string,
      {
        id: r.id,
        company: r.company,
        source: r.source,
        relation: r.relation,
        why: r.why,
        quote: r.quote,
        fromCallId: r.from_call_id,
        fromCustomer: null,
        seller: r.seller,
        industry: r.industry,
        fit: r.fit,
        opener: r.opener,
        status: r.status,
      } as Prospect,
    ]),
  )
  const merged = fromCalls.map((p) => (saved.has(p.id) ? { ...p, status: saved.get(p.id)!.status, opener: saved.get(p.id)!.opener || p.opener } : p))
  const extra = [...saved.values()].filter((p) => !fromCalls.some((f) => f.id === p.id))
  return { profile, prospects: [...merged, ...extra].filter((p) => p.status !== 'dismissed') }
}
