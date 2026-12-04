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

/** Kunden som offerten gäller. */
export interface CrmQuoteContact {
  name: string | null
  company: string | null
  phone: string | null
  email?: string | null
}

/** En rad på offerten. Pris är styckpris exklusive moms. */
export interface CrmQuoteLine {
  name: string
  qty: number
  price: number
}

export interface CrmQuoteInput {
  /** Ref från logCall (t.ex. "deal:123"). Saknas den skapas en ny affär. */
  dealRef?: string
  contact: CrmQuoteContact
  title: string
  lines: CrmQuoteLine[]
  currency: 'SEK'
  /** Sista giltighetsdag, ISO-datum (YYYY-MM-DD). */
  validUntil: string
  sellerEmail?: string | null
}

export interface CrmQuoteResult {
  id: string
  /** Länk till offerten (publik länk om CRM:et har en, annars posten i CRM:et). */
  url: string | null
  /** Om kunden kan signera offerten digitalt via länken. */
  signable: boolean
}

export interface CrmAdapter {
  id: string
  name: string
  logCall(log: CrmCallLog, deal: CrmDeal | null): Promise<CrmResult>
  /** Skapar en offert i CRM:et. Valfri: alla CRM stöder inte offerter. */
  createQuote?(input: CrmQuoteInput): Promise<CrmQuoteResult>
}
