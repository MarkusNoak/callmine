/**
 * Gemensamt gränssnitt mot kundens CRM. Analysen och agenterna pratar bara
 * med det här, så att ett nytt CRM kräver en ny adapter och inget annat.
 */
export interface CrmCallLog {
  customerName: string | null
  company: string | null
  phone: string | null
  sellerEmail: string | null
  summary: string
  /** Hela texten som loggas på kontakten: sammanfattning, signaler, nästa steg. */
  body: string
  occurredAt: string
  appUrl: string | null
}

export interface CrmDeal {
  name: string
  amount: number
  /** Vad värdet bygger på, sparas som beskrivning på affären. */
  basis: string
}

export interface CrmResult {
  /** Id på kontakten eller affären i CRM:et, för länkning. */
  ref: string | null
  url: string | null
  summary: string
}

export interface CrmAdapter {
  id: string
  name: string
  logCall(log: CrmCallLog, deal: CrmDeal | null): Promise<CrmResult>
}
