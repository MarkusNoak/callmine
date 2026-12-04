import 'server-only'
import { getCrm } from '@/lib/crm'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatMoney, SIGNAL_LABELS } from '@/lib/utils'
import type { AgentId, AgentRunStatus, Call } from '@/types'
import { AGENTS } from './registry'

interface Outcome {
  status: AgentRunStatus
  summary: string
  payload?: Record<string, unknown>
}

const appUrl = (id: string) =>
  process.env.APP_URL ? `${process.env.APP_URL.replace(/\/$/, '')}/calls/${id}` : null

const customerLabel = (call: Call) =>
  [call.analysis?.customer_name, call.analysis?.company].filter(Boolean).join(', ') ||
  call.file_name

/** Agentlägen: sparade val, annars agentens standardläge. */
export async function getAgentStates(): Promise<Record<AgentId, boolean>> {
  const { data } = await createAdminClient().from('agent_settings').select('agent, enabled')
  const saved = new Map((data ?? []).map((r) => [r.agent as string, r.enabled as boolean]))
  return Object.fromEntries(
    AGENTS.map((a) => [a.id, a.ready && (saved.get(a.id) ?? a.defaultEnabled)]),
  ) as Record<AgentId, boolean>
}

async function crmAgent(call: Call): Promise<Outcome> {
  const crm = getCrm()
  if (!crm) return { status: 'skipped', summary: 'Inget CRM är kopplat.' }
  const a = call.analysis!
  const signals = a.signals
    .map((s) => `• ${SIGNAL_LABELS[s.type] ?? s.type} (${s.timestamp}): ”${s.quote}”`)
    .join('\n')
  const link = appUrl(call.id)
  const body = [
    `Samtal analyserat av Callmine${call.seller_name ? `, säljare ${call.seller_name}` : ''}.`,
    '',
    a.summary,
    signals && `\nSignaler:\n${signals}`,
    a.is_lead && a.suggested_close && `\nNästa steg: ${a.suggested_close}`,
    link && `\nÖppna i Callmine: ${link}`,
  ]
    .filter(Boolean)
    .join('\n')

  const deal =
    a.is_lead && a.estimated_value_sek > 0
      ? {
          name: `${a.company ?? a.customer_name ?? 'Ny affär'} · Callmine`,
          amount: a.estimated_value_sek,
          basis: a.value_basis,
        }
      : null

  const result = await crm.logCall(
    {
      customerName: a.customer_name,
      company: a.company,
      phone: call.customer_phone,
      sellerEmail: call.seller_email,
      summary: a.summary,
      body,
      occurredAt: call.created_at,
      appUrl: link,
    },
    deal,
  )
  if (result.ref) {
    await createAdminClient().from('calls').update({ crm_ref: result.ref }).eq('id', call.id)
  }
  return { status: 'done', summary: result.summary, payload: { crm: crm.id, ...result } }
}

async function followupAgent(call: Call): Promise<Outcome> {
  const a = call.analysis!
  if (!a.is_lead || !a.follow_up_email.body) {
    return { status: 'skipped', summary: 'Inget lead, inget mejl behövs.' }
  }
  return {
    status: 'needs_approval',
    summary: `Skrev ett uppföljningsmejl till ${customerLabel(call)}. Väntar på godkännande.`,
    payload: { subject: a.follow_up_email.subject, body: a.follow_up_email.body },
  }
}

async function slackAgent(call: Call): Promise<Outcome> {
  const a = call.analysis!
  if (!a.is_lead) return { status: 'skipped', summary: 'Inget lead, ingen ping.' }
  const webhook = process.env.SLACK_WEBHOOK_URL
  if (!webhook) return { status: 'skipped', summary: 'Slack är inte kopplat.' }

  // Valfri koppling från säljarens mejl till Slack-id, så att rätt person nämns.
  let mention = call.seller_name ?? ''
  try {
    const map = JSON.parse(process.env.SLACK_USER_MAP ?? '{}') as Record<string, string>
    if (call.seller_email && map[call.seller_email]) mention = `<@${map[call.seller_email]}>`
  } catch {
    // Felaktig karta: nämn säljaren med namn i stället.
  }

  const top = a.signals[0]
  const value = a.estimated_value_sek > 0 ? ` · ${formatMoney(a.estimated_value_sek)}` : ''
  const link = appUrl(call.id)
  const text = `Nytt lead: ${customerLabel(call)}, ${a.score} av 100${value}`
  const blocks = [
    { type: 'section', text: { type: 'mrkdwn', text: `*${text}*${mention ? `\n${mention}` : ''}` } },
    top && {
      type: 'section',
      text: { type: 'mrkdwn', text: `>${top.quote}\n_${SIGNAL_LABELS[top.type] ?? top.type} vid ${top.timestamp}_` },
    },
    a.suggested_opener && {
      type: 'section',
      text: { type: 'mrkdwn', text: `*Öppna med:* ${a.suggested_opener}` },
    },
    link && {
      type: 'actions',
      elements: [{ type: 'button', text: { type: 'plain_text', text: 'Visa lead' }, url: link }],
    },
  ].filter(Boolean)

  const res = await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, blocks }),
  })
  if (!res.ok) throw new Error(`Slack svarade ${res.status}`)
  return {
    status: 'done',
    summary: `Pingade ${call.seller_name ?? 'säljaren'} i Slack om ${customerLabel(call)}.`,
  }
}

async function coachAgent(call: Call): Promise<Outcome> {
  const tip = call.analysis!.coaching_tip
  if (!tip) return { status: 'skipped', summary: 'Inget tips för det här samtalet.' }
  return {
    status: 'done',
    summary: `Tips till ${call.seller_name ?? 'säljaren'}: ${tip}`,
  }
}

const RUNNERS: Partial<Record<AgentId, (call: Call) => Promise<Outcome>>> = {
  crm: crmAgent,
  followup: followupAgent,
  slack: slackAgent,
  coach: coachAgent,
}

/**
 * Kör de påslagna agenterna för ett färdiganalyserat samtal. Ett fel i en
 * agent sparas och stoppar inte de andra, och samtalet förblir analyserat.
 */
export async function runAgentsForCall(call: Call): Promise<void> {
  if (!call.analysis) return
  const supabase = createAdminClient()
  const states = await getAgentStates()

  for (const agent of AGENTS) {
    const run = RUNNERS[agent.id]
    if (!run || !states[agent.id]) continue
    let outcome: Outcome
    try {
      outcome = await run(call)
    } catch (err) {
      outcome = {
        status: 'failed',
        summary: err instanceof Error ? err.message : 'Okänt fel',
      }
    }
    if (outcome.status === 'skipped') continue
    await supabase.from('agent_runs').insert({
      call_id: call.id,
      agent: agent.id,
      status: outcome.status,
      summary: outcome.summary,
      payload: outcome.payload ?? null,
    })
  }
}
