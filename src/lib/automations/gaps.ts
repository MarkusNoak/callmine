import type { AgentRun, CallRow } from '@/types'
import type { TriggerKind } from './types'

/**
 * Luckor: ställen där en affär håller på att tappas för att något inte
 * gjordes. Räknas fram ur samtalen och agenternas logg, utan språkmodell.
 */
export interface Gap {
  kind: TriggerKind
  callId: string
  customer: string
  seller: string | null
  value: number
  hours: number
  title: string
  detail: string
  fix: string
}

const QUOTE = /offert|prisförslag|kostnadsförslag|avtal/i
const MEETING = /möte|ses|träffas|genomgång|demo|boka/i
const hoursSince = (iso: string, now: number) => Math.max(0, Math.round((now - Date.parse(iso)) / 36e5))

export function detectGaps(calls: CallRow[], runs: AgentRun[], now = Date.now()): Gap[] {
  const gaps: Gap[] = []
  for (const c of calls) {
    const a = c.analysis
    if (c.status !== 'done' || !c.is_lead || !a) continue
    if (c.lead_status === 'won' || c.lead_status === 'lost' || c.lead_status === 'dismissed') continue
    const mine = runs.filter((r) => r.call_id === c.id)
    const customer = a.customer_name || a.company || c.file_name
    const base = { callId: c.id, customer, seller: c.seller_name, value: c.deal_value ?? 0 }
    const age = hoursSince(c.created_at, now)
    const said = `${a.signals.map((s) => s.quote).join(' ')} ${a.suggested_close ?? ''}`

    const quoteSent = mine.some((r) => r.agent === 'quote' && r.status === 'done')
    if (QUOTE.test(said) && !quoteSent && age >= 1) {
      gaps.push({
        ...base,
        kind: 'quote_promised',
        hours: age,
        title: 'Offerten är lovad men inte skickad',
        detail: `Kunden bad om offert för ${age} timmar sedan.`,
        fix: 'Skicka offerten för signering',
      })
    }
    const draft = mine.find((r) => r.agent === 'followup' && r.status === 'needs_approval')
    if (draft && hoursSince(draft.created_at, now) >= 1) {
      gaps.push({
        ...base,
        kind: 'followup_pending',
        hours: hoursSince(draft.created_at, now),
        title: 'Uppföljningsmejlet har inte gått iväg',
        detail: `Utkastet har väntat i ${hoursSince(draft.created_at, now)} timmar.`,
        fix: 'Påminn säljaren',
      })
    }
    if (c.lead_status === 'new' && age >= 24) {
      gaps.push({
        ...base,
        kind: 'untouched',
        hours: age,
        title: 'Ingen har ringt tillbaka',
        detail: `Leadet har legat orört i ${Math.round(age / 24)} dygn.`,
        fix: 'Ge till en annan säljare',
      })
    }
    if (a.signals.some((s) => s.type === 'churn_risk') && !mine.some((r) => r.agent === 'churn' && r.status === 'done')) {
      gaps.push({ ...base, kind: 'churn', hours: age, title: 'Kunden kan lämna, och ingen vet om det', detail: 'Ingen chef har larmats.', fix: 'Larma chefen' })
    }
    if (MEETING.test(said) && !mine.some((r) => r.agent === 'booking') && age >= 2) {
      gaps.push({
        ...base,
        kind: 'meeting_promised',
        hours: age,
        title: 'Mötet nämndes men är inte bokat',
        detail: a.suggested_close ?? 'Kunden ville ses.',
        fix: 'Föreslå tider',
      })
    }
  }
  return gaps.sort((x, y) => y.value - x.value)
}
