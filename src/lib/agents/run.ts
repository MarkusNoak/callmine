import 'server-only'
import { getCrm } from '@/lib/crm'
import { ownsEnvIntegrations, type Scope } from '@/lib/tenant'
import { formatMoney, SIGNAL_LABELS } from '@/lib/utils'
import type { AgentId, AgentRunStatus, Call } from '@/types'
import { AGENTS } from './registry'
import { freeSlots, isGoogleConfigured } from '@/lib/google'

/** Organisationen agenten körs för. shared: om miljövariablernas integrationer (Slack, CRM, Google) är dess. */
interface Ctx extends Scope {
  shared: boolean
}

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
export async function getAgentStates({ db, orgId }: Scope): Promise<Record<AgentId, boolean>> {
  const { data } = await db.from('agent_settings').select('agent, enabled').eq('org_id', orgId)
  const saved = new Map((data ?? []).map((r) => [r.agent as string, r.enabled as boolean]))
  return Object.fromEntries(
    AGENTS.map((a) => [a.id, a.ready && (saved.get(a.id) ?? a.defaultEnabled)]),
  ) as Record<AgentId, boolean>
}

async function crmAgent(call: Call, ctx: Ctx): Promise<Outcome> {
  const crm = ctx.shared ? getCrm() : null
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
    await ctx.db.from('calls').update({ crm_ref: result.ref }).eq('org_id', ctx.orgId).eq('id', call.id)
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

async function slackAgent(call: Call, ctx: Ctx): Promise<Outcome> {
  const a = call.analysis!
  if (!a.is_lead) return { status: 'skipped', summary: 'Inget lead, ingen ping.' }
  const webhook = ctx.shared ? process.env.SLACK_WEBHOOK_URL : undefined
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

const QUOTE_WORDS = /offert|prisförslag|kostnadsförslag|quote|avtal/i

/** Offertrader ur det AI:n hörde: antal och à-pris om de nämndes, annars hela värdet på en rad. */
export function quoteLinesFor(call: Call) {
  const a = call.analysis!
  const name = a.products[0] ?? 'Tjänst'
  const words: Record<string, number> = { en: 1, ett: 1, två: 2, tre: 3, fyra: 4, fem: 5, sex: 6, sju: 7, åtta: 8, nio: 9, tio: 10 }
  const m = a.value_basis?.match(/(\d+|\p{L}+)\s+[^à]*?à\s*([\d\s]+)\s*kr/iu)
  const qty = m ? Number(m[1]) || words[m[1].toLowerCase()] : 0
  const price = m ? Number(m[2].replace(/\s/g, '')) : 0
  const value = call.deal_value ?? a.estimated_value_sek
  if (qty && price) {
    const rest = value - qty * price
    return [{ name, qty, price }, ...(rest > 0 ? [{ name: 'Övrigt enligt samtal', qty: 1, price: rest }] : [])]
  }
  return [{ name, qty: 1, price: value }]
}

async function quoteAgent(call: Call): Promise<Outcome> {
  const a = call.analysis!
  const asked = a.signals.some((s) => QUOTE_WORDS.test(s.quote)) || QUOTE_WORDS.test(a.suggested_close ?? '')
  if (!a.is_lead || !asked) return { status: 'skipped', summary: 'Kunden bad inte om offert.' }
  const lines = quoteLinesFor(call)
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0)
  return {
    status: 'needs_approval',
    summary: `Gjorde en offert till ${customerLabel(call)} på ${formatMoney(total)}. Väntar på att skickas för signering.`,
    payload: { lines, total },
  }
}

async function churnAgent(call: Call, ctx: Ctx): Promise<Outcome> {
  const risk = call.analysis!.signals.find((s) => s.type === 'churn_risk')
  if (!risk) return { status: 'skipped', summary: 'Ingen risk att kunden lämnar.' }
  const webhook = ctx.shared ? (process.env.SLACK_MANAGER_WEBHOOK_URL ?? process.env.SLACK_WEBHOOK_URL) : undefined
  const text = `:rotating_light: Risk att ${customerLabel(call)} lämnar${call.deal_value ? ` (${formatMoney(call.deal_value)})` : ''}\n>${risk.quote}\n${appUrl(call.id) ?? ''}`
  if (webhook) {
    const res = await fetch(webhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })
    if (!res.ok) throw new Error(`Slack svarade ${res.status}`)
  }
  return {
    status: webhook ? 'done' : 'needs_approval',
    summary: webhook
      ? `Larmade chefen om att ${customerLabel(call)} kan lämna.`
      : `${customerLabel(call)} kan lämna. Koppla Slack så larmas chefen direkt.`,
  }
}

const MEETING_WORDS = /möte|ses|träffas|genomgång|demo|boka/i

async function bookingAgent(call: Call, ctx: Ctx): Promise<Outcome> {
  const a = call.analysis!
  if (!MEETING_WORDS.test(`${a.suggested_close ?? ''} ${a.signals.map((s) => s.quote).join(' ')}`)) {
    return { status: 'skipped', summary: 'Kunden ville inte ses.' }
  }
  if (!ctx.shared || !isGoogleConfigured() || !call.seller_email) return { status: 'skipped', summary: 'Google Workspace är inte kopplat.' }
  const slots = await freeSlots(call.seller_email, { count: 3 })
  if (!slots.length) return { status: 'skipped', summary: 'Inga lediga tider de närmaste dagarna.' }
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm', weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
  return {
    status: 'needs_approval',
    summary: `Hittade tider för ett möte med ${customerLabel(call)}: ${slots.map(fmt).join(', ')}.`,
    payload: { slots, minutes: 30 },
  }
}

const RUNNERS: Partial<Record<AgentId, (call: Call, ctx: Ctx) => Promise<Outcome>>> = {
  quote: quoteAgent,
  churn: churnAgent,
  booking: bookingAgent,
  crm: crmAgent,
  followup: followupAgent,
  slack: slackAgent,
  coach: coachAgent,
}

/**
 * Kör de påslagna agenterna för ett färdiganalyserat samtal. Ett fel i en
 * agent sparas och stoppar inte de andra, och samtalet förblir analyserat.
 */
export async function runAgentsForCall(call: Call, scope: Scope): Promise<void> {
  if (!call.analysis) return
  const ctx: Ctx = { ...scope, shared: ownsEnvIntegrations(scope.orgId) }
  const states = await getAgentStates(scope)

  for (const agent of AGENTS) {
    const run = RUNNERS[agent.id]
    if (!run || !states[agent.id]) continue
    let outcome: Outcome
    try {
      outcome = await run(call, ctx)
    } catch (err) {
      outcome = {
        status: 'failed',
        summary: err instanceof Error ? err.message : 'Okänt fel',
      }
    }
    if (outcome.status === 'skipped') continue
    await scope.db.from('agent_runs').insert({
      org_id: scope.orgId,
      call_id: call.id,
      agent: agent.id,
      status: outcome.status,
      summary: outcome.summary,
      payload: outcome.payload ?? null,
    })
  }
}
