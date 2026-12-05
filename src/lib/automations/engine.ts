import 'server-only'
import { ownsEnvIntegrations, type Scope } from '@/lib/tenant'
import { formatMoney } from '@/lib/utils'
import type { AgentRun, Call, CallRow } from '@/types'
import { detectGaps, type Gap } from './gaps'
import { ACTION_LABELS, DEFAULT_AUTOMATIONS, type Automation } from './types'

const link = (id: string) => (process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}/calls/${id}` : '')

/** Slack-webhookarna i miljön tillhör bara PRIMARY_ORG_ID. */
async function slack(scope: Scope, text: string, manager = false) {
  if (!ownsEnvIntegrations(scope.orgId)) return false
  const webhook = (manager && process.env.SLACK_MANAGER_WEBHOOK_URL) || process.env.SLACK_WEBHOOK_URL
  if (!webhook) return false
  const res = await fetch(webhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
  return res.ok
}

/** Sparade automationer, eller standarduppsättningen om inga är sparade. */
export async function loadAutomations({ db, orgId }: Scope): Promise<Automation[]> {
  const { data } = await db.from('automations').select('*').eq('org_id', orgId).order('created_at')
  if (!data?.length) return DEFAULT_AUTOMATIONS
  return data as Automation[]
}

/** Säljaren med minst öppet värde, för omfördelning. */
function leastLoaded(calls: CallRow[], except: string | null) {
  const load = new Map<string, number>()
  for (const c of calls) {
    if (!c.seller_name || !c.is_lead || c.lead_status !== 'new') continue
    load.set(c.seller_name, (load.get(c.seller_name) ?? 0) + (c.deal_value ?? 0))
  }
  return [...load.entries()].filter(([n]) => n !== except).sort((a, b) => a[1] - b[1])[0]?.[0] ?? null
}

/** Utför en automations åtgärder för en lucka eller ett nytt samtal. Returnerar vad som gjordes. */
async function perform(scope: Scope, auto: Automation, call: CallRow, context: string, all: CallRow[]) {
  const { db: supabase, orgId } = scope
  const who = call.analysis?.customer_name || call.analysis?.company || call.file_name
  const value = call.deal_value ? ` (${formatMoney(call.deal_value)})` : ''
  const done: string[] = []
  for (const action of auto.actions) {
    if (action.kind === 'notify_seller') {
      if (await slack(scope, `:zap: ${call.seller_name ?? 'Säljare'}: ${context} – ${who}${value}\n${link(call.id)}`)) done.push('pingade säljaren')
    } else if (action.kind === 'escalate') {
      if (await slack(scope, `:rotating_light: ${context} – ${who}${value}. Säljare: ${call.seller_name ?? '–'}\n${link(call.id)}`, true)) done.push('larmade chefen')
    } else if (action.kind === 'reassign') {
      const next = leastLoaded(all, call.seller_name)
      if (next) {
        await supabase.from('calls').update({ seller_name: next }).eq('org_id', orgId).eq('id', call.id)
        done.push(`gav leadet till ${next}`)
      }
    } else if (action.kind === 'draft_quote' || action.kind === 'draft_followup' || action.kind === 'nova') {
      done.push(ACTION_LABELS[action.kind].toLowerCase())
    }
  }
  const summary = `${auto.name}: ${done.length ? done.join(', ') : 'inget att göra'} för ${who}.`
  await supabase.from('automation_runs').insert({ org_id: orgId, automation_id: auto.id, call_id: call.id, summary })
  return summary
}

const matches = (auto: Automation, call: CallRow) =>
  (auto.conditions.minValue == null || (call.deal_value ?? 0) >= auto.conditions.minValue) &&
  (auto.conditions.minScore == null || (call.score ?? 0) >= auto.conditions.minScore)

/** Körs direkt när ett samtal är analyserat: signal- och churnautomationer. */
export async function runAutomationsForCall(call: Call, scope: Scope) {
  const autos = (await loadAutomations(scope)).filter((a) => a.enabled && matches(a, call))
  const signals = call.analysis?.signals ?? []
  for (const auto of autos) {
    const t = auto.trigger
    if (t.kind === 'signal' && signals.some((s) => !t.signal || s.type === t.signal)) await perform(scope, auto, call, 'Ny köpsignal', [call])
    if (t.kind === 'churn' && signals.some((s) => s.type === 'churn_risk')) await perform(scope, auto, call, 'Risk att kunden lämnar', [call])
  }
}

/**
 * Körs varje timme: letar luckor och låter automationerna täppa till dem.
 * Samma lucka hanteras bara en gång per automation.
 */
export async function sweepGaps(scope: Scope) {
  const { db: supabase, orgId } = scope
  const [{ data: calls }, { data: runs }, { data: handled }] = await Promise.all([
    supabase.from('calls').select('*').eq('org_id', orgId).eq('status', 'done').eq('is_lead', true).limit(1000),
    supabase.from('agent_runs').select('*').eq('org_id', orgId).order('created_at', { ascending: false }).limit(2000),
    supabase.from('automation_runs').select('automation_id, call_id').eq('org_id', orgId).limit(5000),
  ])
  const all = (calls ?? []) as CallRow[]
  const seen = new Set((handled ?? []).map((h) => `${h.automation_id}:${h.call_id}`))
  const gaps = detectGaps(all, (runs ?? []) as AgentRun[])
  const autos = (await loadAutomations(scope)).filter((a) => a.enabled)
  const results: string[] = []
  for (const gap of gaps) {
    const call = all.find((c) => c.id === gap.callId)
    if (!call) continue
    for (const auto of autos) {
      if (auto.trigger.kind !== gap.kind || gap.hours < (auto.trigger.hours ?? 0) || !matches(auto, call)) continue
      if (seen.has(`${auto.id}:${call.id}`)) continue
      results.push(await perform(scope, auto, call, gap.title, all))
    }
  }
  return { gaps: gaps.length, handled: results }
}

/** Täpp till en lucka för hand, från appen. */
export async function fixGap(gap: Pick<Gap, 'kind' | 'callId' | 'title'>, scope: Scope) {
  const { data } = await scope.db.from('calls').select('*').eq('org_id', scope.orgId).eq('id', gap.callId).maybeSingle()
  if (!data) throw new Error('Samtalet hittades inte')
  const auto = (await loadAutomations(scope)).find((a) => a.trigger.kind === gap.kind) ?? {
    id: 'manual',
    name: 'Manuell åtgärd',
    enabled: true,
    trigger: { kind: gap.kind },
    conditions: {},
    actions: [{ kind: 'notify_seller' as const }],
  }
  return perform(scope, auto, data as CallRow, gap.title, [data as CallRow])
}
