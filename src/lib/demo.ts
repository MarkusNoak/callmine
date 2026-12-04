import 'server-only'
import type { Prospect } from './prospect/engine'
import type { Analysis } from '@/lib/analyze'
import type { AgentRun, Call, Turn } from '@/types'

/**
 * Exempeldata för DEMO_MODE=1, så att appen går att visa och granska utan
 * nycklar. Allt är påhittat.
 */

const today = (hhmm: string, daysAgo = 0) => {
  // Svensk vintertid är UTC+1.
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - daysAgo)
  d.setUTCHours(h - 1, m, 0, 0)
  return d.toISOString()
}

const base = {
  storage_path: 'demo.mp3',
  error: null,
  language: 'sv',
  source: 'telephony' as const,
  external_id: null,
  seller_email: null,
  customer_phone: null,
  lead_status_changed_at: null,
  crm_ref: null,
}

const turns = (lines: [string, number, number, string][]): Turn[] =>
  lines.map(([speaker, start, end, text]) => ({ speaker, start, end, text }))

const metrics = (sellerShare: number, wpm = 162, interruptions = 2) => ({
  speakers: [
    { speaker: 'speaker_0', talkSeconds: 200, talkShare: sellerShare, wordsPerMinute: wpm, turns: 14, longestTurnSeconds: 41, avgResponseLatency: 0.6, interruptions },
    { speaker: 'speaker_1', talkSeconds: 120, talkShare: 1 - sellerShare, wordsPerMinute: 141, turns: 13, longestTurnSeconds: 28, avgResponseLatency: 0.9, interruptions: 0 },
  ],
  longPauses: [{ at: 121, seconds: 3.4, brokenBy: 'speaker_1' }],
})

const analysis = (a: Partial<Analysis> & Pick<Analysis, 'customer_name' | 'company' | 'score' | 'signals'>): Analysis => ({
  seller_speaker: 'speaker_0',
  summary: '',
  outcome: 'not_sold',
  objections: [],
  competitors: [],
  products: [],
  industry: null,
  referrals: [],
  is_lead: true,
  why_lead: '',
  suggested_opener: '',
  suggested_close: '',
  estimated_value_sek: 0,
  value_basis: '',
  follow_up_email: { subject: '', body: '' },
  coaching_tip: '',
  ...a,
})

export const DEMO_CALLS: Call[] = [
  {
    ...base,
    id: 'demo-peter',
    created_at: today('09:41'),
    file_name: 'Samtal Wallgrens Måleri',
    status: 'done',
    duration_seconds: 134,
    seller_name: 'Elin Berg',
    customer_phone: '+46 70 123 45 67',
    score: 82,
    is_lead: true,
    lead_status: 'new',
    deal_value: 86400,
    transcript: turns([
      ['speaker_0', 0, 6, 'Hej Peter, Elin på Nordvox. Hur går det med växeln sedan i våras?'],
      ['speaker_1', 7, 14, 'Bra faktiskt, folk gillar att svara från mobilen.'],
      ['speaker_0', 15, 24, 'Vad roligt. Jag ringer mest för att stämma av inför årsskiftet.'],
      ['speaker_1', 25, 38, 'Just det, vi har anställt sex målare till i höst, så vi behöver fler användare.'],
      ['speaker_0', 39, 52, 'Det fixar vi. Varje användare kostar som idag, 1 200 kronor per år.'],
      ['speaker_1', 120, 128, 'Kan du skicka en offert på sex användare till? Helst före fredag.'],
      ['speaker_0', 129, 134, 'Absolut. Jag återkommer om det, jag har ett möte nu.'],
    ]),
    voice_metrics: metrics(0.44, 148, 1),
    analysis: analysis({
      customer_name: 'Peter Wall',
      company: 'Wallgrens Måleri',
      industry: 'Måleri',
      referrals: [
        { company: 'Ståhls Golv & Kakel', relation: 'partner', quote: 'Vi kör nästan alla jobb ihop med Ståhls Golv, de sitter med samma strul med telefonin.', why: 'Samarbetspartner med samma problem som Wallgrens hade.' },
      ],
      score: 82,
      summary: 'Avstämning med befintlig kund. Kunden har anställt sex nya målare och bad om en offert på sex användare till före fredag.',
      why_lead: 'Kunden bad själv om en offert med en tydlig tidsgräns. Säljaren avslutade utan att boka nästa steg.',
      signals: [
        { type: 'upsell', quote: 'Vi har anställt sex målare till i höst, så vi behöver fler användare.', timestamp: '00:25', explanation: 'Fler anställda än nuvarande avtal täcker.' },
        { type: 'buying_signal', quote: 'Kan du skicka en offert på sex användare till? Helst före fredag.', timestamp: '02:00', explanation: 'Kunden ber om offert med tidsgräns.' },
        { type: 'missed_close', quote: 'Jag återkommer om det, jag har ett möte nu.', timestamp: '02:09', explanation: 'Säljaren lämnade en uttalad förfrågan utan nästa steg.' },
      ],
      products: ['Mobil växel'],
      suggested_opener: 'Hej Peter, Elin igen. Du bad om en offert på sex användare till före fredag. Jag har den klar och kan gå igenom den på två minuter.',
      suggested_close: 'Skicka offerten idag och boka en kort genomgång torsdag.',
      estimated_value_sek: 86400,
      value_basis: 'Sex nya användare à 1 200 kr per år, plus uppgradering av befintliga tolv.',
      follow_up_email: {
        subject: 'Offert: sex användare till',
        body: 'Hej Peter,\n\nTack för samtalet. Här kommer offerten på sex användare till, à 1 200 kr per år, så att de nya målarna är igång före årsskiftet.\n\nPassar det med en kort genomgång på torsdag?',
      },
      coaching_tip: 'När kunden ber om en offert, boka tiden för genomgången innan samtalet avslutas.',
    }),
  },
  {
    ...base,
    id: 'demo-anna',
    created_at: today('08:12'),
    file_name: 'Samtal Nordvik Bygg',
    status: 'done',
    duration_seconds: 462,
    seller_name: 'Oskar Nyström',
    score: 87,
    is_lead: true,
    lead_status: 'new',
    deal_value: 120000,
    transcript: turns([
      ['speaker_1', 0, 9, 'Vi är 24 personer nu och avtalet löper ut i januari.'],
      ['speaker_1', 151, 160, 'Vad skulle det kosta för 24 användare med samtalsinspelning?'],
      ['speaker_0', 161, 170, 'Det beror lite på, jag får räkna på det.'],
    ]),
    voice_metrics: metrics(0.41, 151, 0),
    analysis: analysis({
      customer_name: 'Anna Lindqvist',
      company: 'Nordvik Bygg AB',
      industry: 'Bygg',
      referrals: [
        { company: 'Nordvik Fastighetsservice', relation: 'sister_company', quote: 'Systerbolaget Nordvik Fastighetsservice har samma avtal som går ut, ni borde prata med dem också.', why: 'Systerbolag med samma avtal som löper ut.' },
        { company: 'Bergkvist Takläggning', relation: 'supplier', quote: 'Vår underentreprenör Bergkvist Tak frågade vad vi skulle välja.', why: 'Underentreprenör som själv letar ny lösning.' },
      ],
      score: 87,
      summary: 'Kunden vill byta leverantör när avtalet går ut i januari och frågade om pris för 24 användare.',
      why_lead: 'Kunden bad uttryckligen om pris för 24 användare och nuvarande avtal löper ut i januari. Säljaren gav inget pris och bokade inget nästa steg.',
      signals: [
        { type: 'buying_signal', quote: 'Vad skulle det kosta för 24 användare med samtalsinspelning?', timestamp: '02:31', explanation: 'Konkret prisfråga med antal användare.' },
        { type: 'missed_close', quote: 'Det beror lite på, jag får räkna på det.', timestamp: '02:41', explanation: 'Inget pris och inget nästa steg.' },
      ],
      competitors: ['Telavox'],
      suggested_opener: 'Hej Anna, du frågade vad 24 användare med inspelning skulle kosta. Jag har räknat på det.',
      suggested_close: 'Ge priset i samtalet och boka uppstart i januari.',
      estimated_value_sek: 120000,
      value_basis: '24 användare med inspelning, cirka 5 000 kr per användare och år.',
      follow_up_email: { subject: 'Pris för 24 användare', body: 'Hej Anna,\n\nHär är priset för 24 användare med samtalsinspelning, med start när ert avtal går ut i januari.' },
      coaching_tip: 'Ge ett ungefärligt pris direkt när kunden frågar, i stället för att skjuta på det.',
    }),
  },
  {
    ...base,
    id: 'demo-johan',
    created_at: today('08:57'),
    file_name: 'Samtal Ekdala Redovisning',
    status: 'done',
    duration_seconds: 305,
    seller_name: 'Elin Berg',
    score: 74,
    is_lead: true,
    lead_status: 'new',
    deal_value: 48000,
    transcript: turns([['speaker_1', 40, 52, 'Vi har två nya kontor på gång, så vi behöver nog fler nummer.']]),
    voice_metrics: metrics(0.63, 171, 3),
    analysis: analysis({
      customer_name: 'Johan Ek',
      company: 'Ekdala Redovisning',
      industry: 'Redovisning',
      score: 74,
      why_lead: 'Kunden öppnar två nya kontor och nämnde att de behöver fler nummer.',
      signals: [{ type: 'upsell', quote: 'Vi har två nya kontor på gång, så vi behöver nog fler nummer.', timestamp: '00:40', explanation: 'Expansion som kräver fler nummer.' }],
      suggested_opener: 'Hej Johan, du nämnde två nya kontor. Ska vi ordna numren innan de öppnar?',
      estimated_value_sek: 48000,
      value_basis: 'Två kontor med cirka tio användare.',
    }),
  },
  {
    ...base,
    id: 'demo-sara',
    created_at: today('09:03'),
    file_name: 'Samtal Holmtorp Fastigheter',
    status: 'done',
    duration_seconds: 380,
    seller_name: 'Oskar Nyström',
    score: 68,
    is_lead: true,
    lead_status: 'new',
    deal_value: 220000,
    transcript: turns([['speaker_1', 80, 92, 'Ärligt talat funderar vi på att byta när avtalet går ut i mars.']]),
    voice_metrics: metrics(0.66, 176, 4),
    analysis: analysis({
      customer_name: 'Sara Holm',
      company: 'Holmtorp Fastigheter',
      industry: 'Fastigheter',
      referrals: [
        { company: 'Lindholmen Förvaltning', relation: 'peer', quote: 'Lindholmen Förvaltning bytte i våras och är jättenöjda med att allt spelas in.', why: 'Bolag i samma bransch som redan bytt, bra referens och möjlig kund.' },
      ],
      score: 68,
      why_lead: 'Kunden funderar på att byta när avtalet går ut i mars. Värdet som riskeras är stort.',
      signals: [{ type: 'churn_risk', quote: 'Ärligt talat funderar vi på att byta när avtalet går ut i mars.', timestamp: '01:20', explanation: 'Uttalad risk för uppsägning.' }],
      suggested_opener: 'Hej Sara, du nämnde att ni funderar inför mars. Vad skulle behöva bli bättre?',
      estimated_value_sek: 220000,
      value_basis: 'Nuvarande avtal på 220 000 kr per år som riskeras.',
    }),
  },
  {
    ...base,
    id: 'demo-mikael',
    created_at: today('14:20', 2),
    file_name: 'Samtal Strandmark Transport',
    status: 'done',
    duration_seconds: 240,
    seller_name: 'Elin Berg',
    score: 55,
    is_lead: true,
    lead_status: 'won',
    lead_status_changed_at: today('10:00', 1),
    deal_value: 36000,
    transcript: [],
    voice_metrics: metrics(0.47, 150, 1),
    analysis: analysis({
      customer_name: 'Mikael Strand',
      company: 'Strandmark Transport',
      industry: 'Transport',
      score: 55,
      why_lead: 'Kunden frågade om leveranstid för tre nya abonnemang.',
      signals: [{ type: 'buying_signal', quote: 'Hur snabbt kan ni leverera tre abonnemang till?', timestamp: '01:05', explanation: 'Fråga om leveranstid.' }],
      estimated_value_sek: 36000,
    }),
  },
  {
    ...base,
    id: 'demo-bo',
    created_at: today('09:30'),
    file_name: 'Samtal Bergs Bil',
    status: 'done',
    duration_seconds: 96,
    seller_name: 'Oskar Nyström',
    score: 12,
    is_lead: false,
    lead_status: 'new',
    deal_value: null,
    transcript: [],
    voice_metrics: null,
    analysis: analysis({ customer_name: 'Bo Berg', company: 'Bergs Bil', score: 12, is_lead: false, signals: [], why_lead: 'Supportärende om vidarekoppling, inget säljläge.' }),
  },
  {
    ...base,
    id: 'demo-lina',
    created_at: today('09:43'),
    file_name: 'Samtal Åbergs El',
    status: 'analyzing',
    duration_seconds: 188,
    seller_name: 'Oskar Nyström',
    score: null,
    is_lead: false,
    lead_status: 'new',
    deal_value: null,
    transcript: null,
    voice_metrics: null,
    analysis: null,
  },
]

export const DEMO_RUNS: AgentRun[] = [
  { id: 'r0', created_at: today('09:43'), call_id: 'demo-peter', agent: 'quote', status: 'needs_approval', summary: 'Gjorde en offert till Peter Wall, Wallgrens Måleri på 86 400 kr. Väntar på att skickas för signering.', payload: { total: 86400 } },
  { id: 'r1', created_at: today('09:42'), call_id: 'demo-peter', agent: 'crm', status: 'done', summary: 'Loggade samtalet i HubSpot och skapade affären Wallgrens Måleri, 86 400 kr.', payload: null },
  { id: 'r2', created_at: today('09:42'), call_id: 'demo-peter', agent: 'followup', status: 'needs_approval', summary: 'Skrev ett uppföljningsmejl till Peter Wall, Wallgrens Måleri. Väntar på godkännande.', payload: { subject: 'Offert: sex användare till', body: DEMO_CALLS[0].analysis!.follow_up_email.body } },
  { id: 'r3', created_at: today('09:42'), call_id: 'demo-peter', agent: 'slack', status: 'done', summary: 'Pingade Elin Berg i Slack om Peter Wall, Wallgrens Måleri.', payload: null },
  { id: 'r3b', created_at: today('09:05'), call_id: 'demo-sara', agent: 'churn', status: 'done', summary: 'Larmade chefen om att Sara Holm, Holmtorp Fastigheter kan lämna. 220 000 kr står på spel.', payload: null },
  { id: 'r4', created_at: today('09:04'), call_id: 'demo-sara', agent: 'crm', status: 'done', summary: 'Loggade samtalet på kontakten i HubSpot.', payload: null },
  { id: 'r5', created_at: today('08:58'), call_id: 'demo-johan', agent: 'slack', status: 'done', summary: 'Pingade Elin Berg i Slack om Johan Ek, Ekdala Redovisning.', payload: null },
  { id: 'r5b', created_at: today('07:45'), call_id: null, agent: 'nudge', status: 'done', summary: 'Påminde Oskar Nyström om Anna Lindqvist, Nordvik Bygg AB.', payload: null },
  { id: 'r5c', created_at: today('07:45'), call_id: null, agent: 'briefing', status: 'done', summary: 'Skickade morgonbriefen: 3 nya möjligheter, 254 400 kr. Ring Anna Lindqvist först.', payload: null },
  { id: 'r6', created_at: today('08:13'), call_id: 'demo-anna', agent: 'crm', status: 'done', summary: 'Loggade samtalet i HubSpot och skapade affären Nordvik Bygg AB, 120 000 kr.', payload: null },
]

export const DEMO_AUTOMATION_RUNS = [
  { id: 'a1', created_at: today('09:44'), automation_id: 'hot-lead', call_id: 'demo-anna', summary: 'Het köpsignal går till säljaren direkt: pingade säljaren, nova säger till för Anna Lindqvist.' },
  { id: 'a2', created_at: today('09:06'), automation_id: 'churn-escalate', call_id: 'demo-sara', summary: 'Kund på väg att lämna eskaleras: larmade chefen för Sara Holm.' },
  { id: 'a3', created_at: today('08:17'), automation_id: 'quote-promise', call_id: 'demo-johan', summary: 'Lovad offert skickas samma dag: gjorde ett offertutkast, pingade säljaren för Johan Ek.' },
  { id: 'a4', created_at: today('07:52', 1), automation_id: 'untouched-48', call_id: 'demo-mikael', summary: 'Orört lead i två dagar går vidare: gav leadet till Elin Berg för Mikael Strand.' },
]

/** Liknande bolag i exempelläget, som om bolagsdata vore kopplad. */
export const DEMO_PROSPECTS: Prospect[] = [
  {
    id: 'look-1',
    company: 'Sjöberg Måleri & Fasad',
    source: 'lookalike',
    relation: null,
    why: 'Måleri med 18 anställda som växt 30 % på två år, samma läge som Wallgrens.',
    quote: null,
    fromCallId: null,
    fromCustomer: null,
    seller: 'Elin Berg',
    industry: 'Måleri',
    fit: 78,
    opener: 'Hej! Vi jobbar med flera måleribolag som vuxit snabbt, och det vi hör oftast är att telefonin inte hänger med när fler målare anställs. Är det värt tio minuter nästa vecka att se om det gäller er också?',
    status: 'new',
  },
  {
    id: 'look-2',
    company: 'Vretens Bygg & Montage',
    source: 'lookalike',
    relation: null,
    why: 'Byggbolag med 40 anställda och tre nya kontor, liknar Nordvik Bygg.',
    quote: null,
    fromCallId: null,
    fromCustomer: null,
    seller: 'Oskar Nyström',
    industry: 'Bygg',
    fit: 71,
    opener: 'Hej! Vi hjälper flera byggbolag som öppnar nya kontor att få alla nummer och inspelningar på ett ställe. Är det värt tio minuter nästa vecka att se om det passar er?',
    status: 'new',
  },
]
