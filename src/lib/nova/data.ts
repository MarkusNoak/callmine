import 'server-only'
import type { CallRow } from '@/types'
import type { NovaLead } from './engine'

/** Leads i den form Nova arbetar med. */
export function toNovaLeads(calls: CallRow[]): NovaLead[] {
  return calls
    .filter((c) => c.status === 'done' && c.is_lead && c.analysis)
    .map((c) => {
      const a = c.analysis!
      const top = a.signals[0]
      return {
        id: c.id,
        customer: a.customer_name || a.company || c.file_name,
        company: a.company,
        seller: c.seller_name,
        value: c.deal_value ?? a.estimated_value_sek ?? 0,
        score: c.score ?? 0,
        signal: top?.type ?? null,
        quote: top?.quote ?? null,
        opener: a.suggested_opener || null,
        close: a.suggested_close || null,
        status: c.lead_status,
        phone: c.customer_phone,
        churn: a.signals.some((s) => s.type === 'churn_risk'),
        created: c.created_at,
      }
    })
}
