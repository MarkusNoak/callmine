/**
 * Veckans affär: den största affären Callmine hjälpte till att vinna, som ett
 * kort att dela. Rena funktioner utan serverberoenden, så att samma texter
 * kan räknas fram både i bildrutten och i webbläsaren när reglagen ändras.
 */
import type { CallRow } from '@/types'
import { formatMoney, stockholmDay } from '@/lib/utils'

const DAY = 86400000

export type DealKind = 'week' | 'month' | 'open'

export interface DealOfWeek {
  kind: DealKind
  callId: string
  value: number
  company: string
  /** Kunden utan namn, t.ex. "Ett måleriföretag i Stockholm". */
  anonymous: string
  seller: string | null
  quote: string | null
  /** Citatet med kundens och bolagets namn bortplockade. */
  quoteAnon: string | null
  /** Dagar från samtal till vunnen affär, eller sedan samtalet för en öppen möjlighet. */
  days: number
  label: string
  sellers: string[]
}

export interface ShareOptions {
  anon: boolean
  /** Ett säljarnamn, eller 'team' för hela teamet. */
  seller: string
}

export const TEAM = 'team'

const value = (c: CallRow) => c.deal_value ?? c.analysis?.estimated_value_sek ?? 0
const time = (iso: string | null | undefined) => new Date(iso ?? 0).getTime()

// Signalen som oftast är början på en affär kommer först.
const SIGNAL_ORDER = ['buying_signal', 'missed_close', 'upsell', 'cross_sell', 'churn_risk']

// Riktnummer räcker för att säga var kunden finns utan att röja vem det är.
const AREA: [string, string][] = [
  ['8', 'Stockholm'],
  ['31', 'Göteborg'],
  ['40', 'Malmö'],
  ['46', 'Lund'],
  ['42', 'Helsingborg'],
  ['18', 'Uppsala'],
  ['13', 'Linköping'],
  ['11', 'Norrköping'],
  ['19', 'Örebro'],
  ['21', 'Västerås'],
  ['16', 'Eskilstuna'],
  ['35', 'Halmstad'],
  ['36', 'Jönköping'],
  ['54', 'Karlstad'],
  ['60', 'Sundsvall'],
  ['90', 'Umeå'],
  ['920', 'Luleå'],
  ['23', 'Falun'],
  ['26', 'Gävle'],
  ['480', 'Kalmar'],
  ['470', 'Växjö'],
]

function city(phone: string | null) {
  if (!phone) return null
  const digits = phone.replace(/[^\d+]/g, '').replace(/^\+46|^0046|^0/, '')
  // Mobilnummer säger ingenting om orten.
  if (/^7/.test(digits)) return null
  return [...AREA].sort((a, b) => b[0].length - a[0].length).find(([code]) => digits.startsWith(code))?.[1] ?? null
}

/** Branschen som ett ord: "Måleri" blir "måleriföretag", "Fastigheter" blir "företag inom fastigheter". */
export function anonymousCustomer(industry: string | null | undefined, phone: string | null = null) {
  const where = city(phone)
  const tail = where ? ` i ${where}` : ''
  const raw = industry?.trim()
  if (!raw) return `Ett företag${tail}`
  if (/^[A-ZÅÄÖ0-9]{2,5}$/.test(raw)) return `Ett ${raw}-företag${tail}`
  const word = raw.toLowerCase()
  if (/\s/.test(word) || /er$/.test(word)) return `Ett företag inom ${word}${tail}`
  // Fogemorfemet: redovisning blir redovisningsföretag, måleri blir måleriföretag.
  const joint = /(ning|tion|het|dom|skap|else|ing|tet)$/.test(word) ? 's' : ''
  return `Ett ${word}${joint}företag${tail}`
}

function strip(quote: string, names: (string | null | undefined)[]) {
  let out = quote
  const parts = names
    .flatMap((n) => (n ? [n, n.replace(/\s+(AB|HB|KB|Aktiebolag)$/i, ''), ...n.split(/\s+/)] : []))
    .filter((p) => p.length >= 3 && !/^(AB|HB|KB)$/i.test(p))
    .sort((a, b) => b.length - a.length)
  for (const p of parts) out = out.replace(new RegExp(p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '…')
  return out.replace(/(…\s*)+/g, '… ').replace(/\s+([,.!?])/g, '$1').trim()
}

function keyQuote(c: CallRow) {
  const signals = [...(c.analysis?.signals ?? [])].sort((a, b) => SIGNAL_ORDER.indexOf(a.type) - SIGNAL_ORDER.indexOf(b.type))
  const q = signals[0]?.quote?.trim()
  if (!q) return null
  // Bilden har plats för ett par rader, inte ett helt stycke.
  return q.length > 170 ? `${q.slice(0, 167).replace(/\s+\S*$/, '')} …` : q
}

/** Plockar veckans affär: vunnen i veckan, annars i månaden, annars den hetaste öppna möjligheten. */
export function dealOfWeek(calls: CallRow[], now = Date.now()): DealOfWeek | null {
  const leads = calls.filter((c) => c.status === 'done' && c.is_lead)
  const wonAt = (c: CallRow) => time(c.lead_status_changed_at ?? c.created_at)
  const won = leads.filter((c) => c.lead_status === 'won' && wonAt(c) <= now)
  const biggest = (xs: CallRow[]) => [...xs].sort((a, b) => value(b) - value(a))[0]
  const month = stockholmDay(new Date(now)).slice(0, 7)

  let kind: DealKind = 'week'
  let pick = biggest(won.filter((c) => wonAt(c) >= now - 7 * DAY))
  if (!pick) {
    kind = 'month'
    pick = biggest(won.filter((c) => stockholmDay(new Date(wonAt(c))).slice(0, 7) === month))
  }
  if (!pick) {
    kind = 'open'
    pick = [...leads.filter((c) => c.lead_status === 'new' || c.lead_status === 'contacted')].sort(
      (a, b) => (b.score ?? 0) - (a.score ?? 0) || value(b) - value(a),
    )[0]
  }
  if (!pick) return null

  const a = pick.analysis
  const quote = keyQuote(pick)
  const end = kind === 'open' ? now : wonAt(pick)
  const fmt = (t: number) => new Date(t).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', timeZone: 'Europe/Stockholm' })
  const label =
    kind === 'month'
      ? new Date(now).toLocaleDateString('sv-SE', { month: 'long', year: 'numeric', timeZone: 'Europe/Stockholm' })
      : `${fmt(now - 7 * DAY)} – ${fmt(now)}`
  return {
    kind,
    callId: pick.id,
    value: value(pick),
    company: a?.company || a?.customer_name || 'Kunden',
    anonymous: anonymousCustomer(a?.industry, pick.customer_phone),
    seller: pick.seller_name,
    quote,
    quoteAnon: quote ? strip(quote, [a?.company, a?.customer_name]) : null,
    days: Math.max(0, Math.round((end - time(pick.created_at)) / DAY)),
    label,
    sellers: [...new Set(leads.map((c) => c.seller_name).filter(Boolean))] as string[],
  }
}

/** Säljaren som får äran, bara namn som finns i teamet. */
export function creditFor(d: DealOfWeek, seller: string | null | undefined) {
  if (seller === TEAM) return TEAM
  if (seller && d.sellers.includes(seller)) return seller
  return d.seller ?? TEAM
}

export const titleOf = (d: DealOfWeek) =>
  d.kind === 'week' ? 'Veckans affär' : d.kind === 'month' ? 'Månadens affär' : 'Veckans största möjlighet'

export const statusOf = (d: DealOfWeek) => (d.kind === 'open' ? 'Möjlighet' : 'Räddad')

/** Allt som står på kortet, så att bilden och sidan säger exakt samma sak. */
export function cardText(d: DealOfWeek, o: ShareOptions) {
  const credit = creditFor(d, o.seller)
  const who = credit === TEAM ? 'säljteamet' : credit
  const n = d.days === 1 ? '1 dag' : `${d.days} dagar`
  const days = d.days === 0 ? (d.kind === 'open' ? 'I dag' : 'Samma dag') : n
  return {
    title: titleOf(d),
    status: statusOf(d),
    label: d.label,
    value: formatMoney(d.value),
    customer: o.anon ? d.anonymous : d.company,
    seller: d.kind === 'open' ? `Ligger hos ${who}` : `Vunnen av ${who}`,
    quote: o.anon ? d.quoteAnon : d.quote,
    days,
    daysNote: d.kind === 'open' ? (d.days === 0 ? 'hittad i samtalet' : 'sedan samtalet') : 'från samtal till affär',
  }
}

/** Inlägget till LinkedIn: glad men saklig, säljaren i centrum, högst två hashtaggar. */
export function linkedInText(d: DealOfWeek, o: ShareOptions) {
  const t = cardText(d, o)
  const credit = creditFor(d, o.seller)
  const who = credit === TEAM ? 'säljteamet' : credit
  const thanks = credit === TEAM ? 'Stort grattis till hela säljteamet.' : `Stort grattis, ${credit.split(' ')[0]}.`
  const customer = o.anon ? t.customer.charAt(0).toLowerCase() + t.customer.slice(1) : t.customer
  const said = t.quote ? ` Kunden sa: "${t.quote}"` : ''
  if (d.kind === 'open') {
    return [
      `Veckans största möjlighet hos oss: ${t.value}, ännu inte i hamn.`,
      `Den hittades i ett samtal som redan var ringt.${said} Callmine flaggade det, och nu ligger den hos ${who}.`,
      `Kunden: ${customer}.`,
      'Vi återkommer när den är vunnen.',
      '#försäljning #callmine',
    ].join('\n\n')
  }
  const span = d.days === 0 ? 'Samma dag var affären klar.' : `${t.days} senare var affären klar.`
  return [
    `${t.title} hos oss: ${t.value}.`,
    `Det började med en mening i ett samtal som redan var ringt.${said} Callmine flaggade det och ${who} tog det därifrån. ${span}`,
    `Kunden: ${customer}.`,
    `${thanks} Det är så vi vill jobba: lyssna en gång till och följa upp det som faktiskt sades.`,
    '#försäljning #callmine',
  ].join('\n\n')
}

/** Till teamets Slack: internt, så kunden får heta vad den heter. */
export function slackText(d: DealOfWeek, o: ShareOptions) {
  const t = cardText(d, { ...o, anon: false })
  const said = t.quote ? `\nKunden sa: "${t.quote}"` : ''
  const span = d.kind === 'open' ? '' : `, ${t.days.toLowerCase()} från samtal till affär`
  return `${t.title}: ${t.customer}, ${t.value}. ${t.seller}${span}.${said}`
}

export function imageUrl(o: ShareOptions) {
  const q = new URLSearchParams({ anon: o.anon ? '1' : '0', seller: o.seller })
  return `/api/share/deal?${q}`
}
