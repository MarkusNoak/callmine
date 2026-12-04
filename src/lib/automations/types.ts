/**
 * Automationer: "När något händer, om villkoren stämmer, gör det här."
 * Ren data, så att de kan visas, sparas och köras på samma sätt överallt.
 */

export type TriggerKind =
  | 'signal' // En signal hittas i ett samtal eller mejl
  | 'churn' // Kunden låter som att den kan lämna
  | 'untouched' // Ett lead har inte rörts på X timmar
  | 'quote_promised' // Kunden bad om offert men ingen har skickats på X timmar
  | 'followup_pending' // Ett mejlutkast har väntat på godkännande i X timmar
  | 'meeting_promised' // Ett möte nämndes men inget är bokat på X timmar

export type ActionKind =
  | 'notify_seller' // Ping till säljaren i Slack
  | 'escalate' // Larm till chefen
  | 'reassign' // Ge leadet till en annan säljare
  | 'draft_quote' // Gör ett offertutkast
  | 'draft_followup' // Gör ett uppföljningsmejl
  | 'nova' // Nova säger till i appen

export interface Automation {
  id: string
  name: string
  enabled: boolean
  trigger: { kind: TriggerKind; signal?: string; hours?: number }
  conditions: { minValue?: number; minScore?: number }
  actions: { kind: ActionKind; to?: string }[]
}

export const TRIGGER_LABELS: Record<TriggerKind, string> = {
  signal: 'En köpsignal hittas',
  churn: 'Kunden kan lämna',
  untouched: 'Leadet ligger orört',
  quote_promised: 'Offert lovad men inte skickad',
  followup_pending: 'Mejlet väntar på godkännande',
  meeting_promised: 'Möte nämnt men inte bokat',
}

export const ACTION_LABELS: Record<ActionKind, string> = {
  notify_seller: 'Pinga säljaren',
  escalate: 'Larma chefen',
  reassign: 'Ge leadet till en annan säljare',
  draft_quote: 'Gör ett offertutkast',
  draft_followup: 'Skriv uppföljningsmejl',
  nova: 'Nova säger till',
}

/** Automationerna man får från start. Skyddsnätet under säljaren. */
export const DEFAULT_AUTOMATIONS: Automation[] = [
  {
    id: 'hot-lead',
    name: 'Het köpsignal går till säljaren direkt',
    enabled: true,
    trigger: { kind: 'signal', signal: 'buying_signal' },
    conditions: { minScore: 75 },
    actions: [{ kind: 'notify_seller' }, { kind: 'nova' }],
  },
  {
    id: 'quote-promise',
    name: 'Lovad offert skickas samma dag',
    enabled: true,
    trigger: { kind: 'quote_promised', hours: 4 },
    conditions: {},
    actions: [{ kind: 'draft_quote' }, { kind: 'notify_seller' }],
  },
  {
    id: 'untouched-48',
    name: 'Orört lead i två dagar går vidare',
    enabled: true,
    trigger: { kind: 'untouched', hours: 48 },
    conditions: { minValue: 50000 },
    actions: [{ kind: 'notify_seller' }, { kind: 'reassign', to: 'Den säljare med lägst belastning' }],
  },
  {
    id: 'churn-escalate',
    name: 'Kund på väg att lämna eskaleras',
    enabled: true,
    trigger: { kind: 'churn' },
    conditions: { minValue: 100000 },
    actions: [{ kind: 'escalate' }, { kind: 'nova' }],
  },
  {
    id: 'followup-stuck',
    name: 'Uppföljningsmejl som fastnat',
    enabled: true,
    trigger: { kind: 'followup_pending', hours: 24 },
    conditions: {},
    actions: [{ kind: 'notify_seller' }],
  },
  {
    id: 'meeting-promise',
    name: 'Utlovat möte bokas',
    enabled: false,
    trigger: { kind: 'meeting_promised', hours: 24 },
    conditions: {},
    actions: [{ kind: 'notify_seller' }, { kind: 'nova' }],
  },
]
