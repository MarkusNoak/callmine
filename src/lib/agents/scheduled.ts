import 'server-only'
import { analyzeCall } from '@/lib/analyze'
import { learnedContext } from '@/lib/learning/history'
import { isGoogleConfigured, recentMail } from '@/lib/google'
import { ownsEnvIntegrations, type Scope } from '@/lib/tenant'
import { formatMoney } from '@/lib/utils'
import { computeVoiceMetrics } from '@/lib/voice-metrics'
import type { Call } from '@/types'
import { getAgentStates, runAgentsForCall } from './run'
import { getBusinessProfile } from '@/lib/profile/store'

const label = (c: Call) => [c.analysis?.customer_name, c.analysis?.company].filter(Boolean).join(', ') || c.file_name
const link = (id: string) => (process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}/calls/${id}` : '')

/** Slack-webhooken i miljön tillhör bara PRIMARY_ORG_ID. */
async function slack(scope: Scope, text: string) {
  const webhook = ownsEnvIntegrations(scope.orgId) ? process.env.SLACK_WEBHOOK_URL : undefined
  if (!webhook) return false
  const res = await fetch(webhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
  return res.ok
}

async function log(scope: Scope, agent: string, status: string, summary: string, callId: string | null = null) {
  await scope.db.from('agent_runs').insert({ org_id: scope.orgId, agent, status, summary, call_id: callId })
}

/** Påminnelse: leads som legat orörda i två dagar. */
async function nudge(scope: Scope, calls: Call[]) {
  const stale = calls.filter(
    (c) => c.is_lead && c.lead_status === 'new' && Date.now() - Date.parse(c.created_at) > 2 * 864e5,
  )
  for (const c of stale.slice(0, 10)) {
    const sent = await slack(
      scope,
      `:bell: ${c.seller_name ?? 'Säljare'}, ${label(c)} har väntat i ${Math.round((Date.now() - Date.parse(c.created_at)) / 864e5)} dagar.` +
        `${c.analysis?.suggested_opener ? `\nÖppna med: ${c.analysis.suggested_opener}` : ''}\n${link(c.id)}`,
    )
    if (sent) await log(scope, 'nudge', 'done', `Påminde ${c.seller_name ?? 'säljaren'} om ${label(c)}.`, c.id)
  }
  return stale.length
}

/** Morgonbrief: gårdagens fynd och dagens viktigaste samtal. */
async function briefing(scope: Scope, calls: Call[]) {
  const since = Date.now() - 864e5
  const fresh = calls.filter((c) => c.is_lead && Date.parse(c.created_at) > since)
  const open = calls.filter((c) => c.is_lead && c.lead_status === 'new').sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  const value = fresh.reduce((s, c) => s + (c.deal_value ?? 0), 0)
  const lines = [
    `:sunrise: *God morgon.* Igår hittade Callmine ${fresh.length} möjligheter värda ${formatMoney(value)}.`,
    open.length ? `Ring först:` : 'Inga öppna leads just nu.',
    ...open.slice(0, 3).map((c, i) => `${i + 1}. ${label(c)}, ${c.score} %${c.deal_value ? `, ${formatMoney(c.deal_value)}` : ''} (${c.seller_name ?? '–'})`),
  ]
  if (await slack(scope, lines.join('\n'))) await log(scope, 'briefing', 'done', `Skickade morgonbriefen: ${fresh.length} nya möjligheter.`)
}

/** Mejlanalys: nya mejl i inkorgen analyseras som samtal och blir leads när de har signaler. */
async function scanMail(scope: Scope) {
  // Inkorgen i miljön (Google Workspace) tillhör bara PRIMARY_ORG_ID.
  if (!isGoogleConfigured() || !ownsEnvIntegrations(scope.orgId)) return 0
  const { db: supabase, orgId } = scope
  const mails = await recentMail({ max: 15 })
  let found = 0
  for (const m of mails) {
    if (!m.text.trim()) continue
    const { data: existing } = await supabase.from('calls').select('id').eq('org_id', orgId).eq('source', 'email').eq('external_id', m.threadId).maybeSingle()
    if (existing) continue
    const turns = [{ speaker: 'Kund', start: 0, end: 0, text: `${m.subject}\n\n${m.text}` }]
    const profile = await getBusinessProfile(scope)
    const analysis = await analyzeCall(turns, computeVoiceMetrics(turns), profile, await learnedContext(scope, turns, profile))
    const { data: row } = await supabase
      .from('calls')
      .insert({
        org_id: orgId,
        file_name: `Mejl: ${m.subject || m.from}`,
        storage_path: '',
        status: 'done',
        source: 'email',
        external_id: m.threadId,
        transcript: turns,
        analysis,
        score: analysis.score,
        is_lead: analysis.is_lead,
        deal_value: analysis.estimated_value_sek || null,
      })
      .select('*')
      .single()
    if (row && analysis.is_lead) {
      found++
      await runAgentsForCall(row as Call, scope)
    }
  }
  if (mails.length) await log(scope, 'mail', 'done', `Läste ${mails.length} mejl och hittade ${found} möjligheter.`)
  return found
}

/** Körs varje morgon av schemaläggaren, en gång per organisation. Varje agent körs bara om den är påslagen. */
export async function runDaily(scope: Scope) {
  const states = await getAgentStates(scope)
  const { data } = await scope.db.from('calls').select('*').eq('org_id', scope.orgId).eq('status', 'done').order('created_at', { ascending: false }).limit(500)
  const calls = (data ?? []) as Call[]
  const result: Record<string, number | boolean> = {}
  if (states.mail) result.mail = await scanMail(scope)
  if (states.nudge) result.nudge = await nudge(scope, calls)
  if (states.briefing) {
    await briefing(scope, calls)
    result.briefing = true
  }
  return result
}
