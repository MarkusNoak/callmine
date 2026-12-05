import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import type { Turn } from '@/types'
import type { VoiceMetrics } from '@/lib/voice-metrics'
import { profileContext, type BusinessProfile } from '@/lib/profile/types'
import { completeJsonLocally } from '@/lib/analyze-local'
import { groundAnalysis } from '@/lib/learning/grounding'

const SignalSchema = z.object({
  type: z.enum([
    'missed_close',
    'buying_signal',
    'upsell',
    'cross_sell',
    'churn_risk',
  ]),
  quote: z
    .string()
    .describe('Ordagrant citat ur transkriptet som belägger signalen.'),
  timestamp: z.string().describe('Tidpunkt i samtalet, formatet mm:ss.'),
  explanation: z.string().describe('En mening om varför detta är en signal.'),
})

export const AnalysisSchema = z.object({
  seller_speaker: z
    .string()
    .describe('Talar-id för säljaren eller agenten, t.ex. speaker_0.'),
  customer_name: z.string().nullable(),
  company: z.string().nullable(),
  industry: z.string().nullable().describe('Kundens bransch med ett eller två ord, t.ex. "Måleri" eller "Fastigheter". Null om det inte framgår.'),
  referrals: z
    .array(
      z.object({
        company: z.string().describe('Bolaget som nämns.'),
        relation: z.enum(['partner', 'sister_company', 'customer', 'supplier', 'peer', 'competitor_user']),
        quote: z.string().describe('Ordagrant citat där bolaget nämns.'),
        why: z.string().describe('En mening om varför bolaget kan behöva samma lösning.'),
      }),
    )
    .describe('Andra bolag som kunden nämner och som kan behöva samma sak: partner, systerbolag, kunder, leverantörer eller bolag i samma läge. Tom lista om inga nämns.'),
  summary: z.string().describe('Två till tre meningar om samtalet.'),
  outcome: z.enum(['sold', 'not_sold', 'follow_up_booked', 'unclear']),
  signals: z.array(SignalSchema),
  objections: z
    .array(z.string())
    .describe('Kundens invändningar, en per rad, kortfattat.'),
  competitors: z.array(z.string()).describe('Konkurrenter som nämns vid namn.'),
  products: z.array(z.string()).describe('Produkter eller tjänster som diskuteras.'),
  is_lead: z
    .boolean()
    .describe('Sant om samtalet är värt ett uppföljande säljsamtal.'),
  score: z
    .number()
    .describe(
      'Heltal 0–100: sannolikhet att ett uppföljande samtal leder till affär eller räddar kunden.',
    ),
  why_lead: z
    .string()
    .describe('Varför detta är (eller inte är) ett lead, med hänvisning till belägg.'),
  suggested_opener: z
    .string()
    .describe('Öppningsreplik för uppföljningssamtalet. Tom sträng om inget lead.'),
  suggested_close: z
    .string()
    .describe('Förslag på avslut eller nästa steg. Tom sträng om inget lead.'),
  estimated_value_sek: z
    .number()
    .describe(
      'Uppskattat affärsvärde i kronor för ett års avtal om uppföljningen lyckas. Vid churnrisk: värdet som riskeras. 0 om underlag saknas.',
    ),
  value_basis: z
    .string()
    .describe('Vad uppskattningen bygger på, t.ex. antal användare och nämnt pris. Tom sträng om 0.'),
  follow_up_email: z.object({
    subject: z.string().describe('Ämnesrad. Tom sträng om inget lead.'),
    body: z
      .string()
      .describe('Kort uppföljningsmejl i säljarens namn, utan hälsningsfras med namn på slutet. Tom sträng om inget lead.'),
  }),
  coaching_tip: z
    .string()
    .describe('Ett konkret tips till säljaren om vad som kunde ha gjorts bättre i samtalet, en till två meningar.'),
})

export type Analysis = z.infer<typeof AnalysisSchema>

const SYSTEM = `Du analyserar inspelade sälj- och kundtjänstsamtal åt en säljchef. Målet är att hitta affärer som missades i samtal som redan har ägt rum, så att rätt kunder blir uppringda igen.

Leta efter:
- missed_close: kunden visade tydligt intresse men säljaren bad aldrig om affären eller bokade inget nästa steg.
- buying_signal: kunden frågar om pris, leveranstid, villkor eller hur man kommer igång, eller beskriver ett konkret behov.
- upsell / cross_sell: kunden nämner ett behov som en större eller annan produkt löser.
- churn_risk: kunden uttrycker missnöje, nämner uppsägning eller jämför med en konkurrent.

Notera också andra bolag som kunden nämner och som kan behöva samma lösning (referrals), till exempel ett systerbolag, en samarbetspartner eller en bekant i branschen. Ta bara med bolag som nämns vid namn och belägg med citat.

Regler:
- Varje signal ska beläggas med ett ordagrant citat ur transkriptet. Hittar du inget citat finns ingen signal.
- Att kunden nämner ett ämne är inte köpintresse. Bedöm det i sammanhanget.
- Samtalsmåtten (talandel, taltempo, svarslatens, pauser, avbrott) är svaga indikationer. Använd dem för att stärka eller försvaga en bedömning som texten redan stöder, till exempel en lång paus före ett ja eller en säljare som pratar 80 % av tiden. Dra inga slutsatser från måtten ensamma.
- Ett samtal som slutade i affär utan kvarvarande möjlighet är inget lead. Ett samtal utan signaler är inget lead. Sätt då is_lead till false och en låg poäng.
- Poängen ska spegla hur sannolikt ett uppföljande samtal ger resultat: 80+ betyder tydligt, uttalat intresse som aldrig fångades upp; 50–79 rimlig möjlighet; under 50 svagt eller osäkert.
- Öppningsrepliken ska knyta an till något kunden faktiskt sa, så att uppringningen känns motiverad för kunden.
- Affärsvärdet ska bygga på det som sägs i samtalet: antal användare, nämnda priser, avtalets storlek. Finns en prislista i verksamhetsprofilen, räkna med den och skriv i value_basis vilka rader du använt. Gissa inte fritt; saknas underlag, sätt 0.
- Verksamhetsprofilen, om den finns, beskriver säljarens eget bolag. Använd dess signalfraser som ledtrådar, inte som bevis: citatet avgör. Skriv öppningsrepliken och uppföljningsmejlet i profilens tonläge.
- Uppföljningsmejlet ska vara kort, sakligt och utgå från det kunden bad om. Lova inget som inte sades i samtalet.
- Historiken, om den finns, är liknande tidigare samtal hos samma bolag med utfall och säljarnas rättelser. Använd den som kalibrering av poäng, värde och vilka signaler som brukar hålla, inte som fakta om det här samtalet: belägg och citat kommer bara ur transkriptet.

Skriv alla fritextfält på svenska, kort och konkret.`

const mmss = (seconds: number) => {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** Systemprompten, för exporten för träning, så att en egen modell tränas på samma instruktioner. */
export { SYSTEM as ANALYSIS_SYSTEM }

export function formatTranscript(turns: Turn[]) {
  return turns.map((t) => `[${mmss(t.start)}] ${t.speaker}: ${t.text}`).join('\n')
}

/**
 * Vilken modell som analyserar. ANALYZE_PROVIDER: "claude" (standard) eller
 * "local", en egen öppen modell bakom ett OpenAI-kompatibelt API (se analyze-local.ts).
 */
export function analyzeProvider(): 'claude' | 'local' {
  const provider = (process.env.ANALYZE_PROVIDER || 'claude').trim().toLowerCase()
  if (provider === 'claude' || provider === 'local') return provider
  throw new Error(`Okänd ANALYZE_PROVIDER: ${provider}`)
}

/**
 * Meddelandet till modellen: verksamheten, historiken, transkriptet och samtalsmåtten.
 * Exporten för träning (scripts/export-training.ts) använder samma text som indata.
 */
export function analysisInput(business: string, history: string, turns: Turn[], metrics: VoiceMetrics) {
  return `${business ? `<verksamhet>\n${business}\n</verksamhet>\n\n` : ''}${history ? `<historik>\n${history}\n</historik>\n\n` : ''}<transkript>\n${formatTranscript(turns)}\n</transkript>\n\n<samtalsmatt>\n${JSON.stringify(metrics, null, 2)}\n</samtalsmatt>`
}

/** Poängen 0–100 och värdet i hela kronor, oavsett modell. */
const normalize = (analysis: Analysis): Analysis => ({
  ...analysis,
  score: Math.max(0, Math.min(100, Math.round(analysis.score))),
  estimated_value_sek: Math.max(0, Math.round(analysis.estimated_value_sek)),
})

/**
 * Analyserar ett samtal. `history` är texten från learnedContext (lib/learning/history.ts):
 * liknande samtal hos samma organisation och vad som hände med dem.
 */
export async function analyzeCall(
  turns: Turn[],
  metrics: VoiceMetrics,
  profile?: BusinessProfile,
  history = '',
): Promise<Analysis> {
  const business = profile ? profileContext(profile) : ''
  if (analyzeProvider() === 'local') {
    return groundAnalysis(
      normalize(await completeJsonLocally(SYSTEM, analysisInput(business, history, turns, metrics), AnalysisSchema)),
      turns,
    )
  }
  const client = new Anthropic()

  const response = await client.beta.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    // Vid en policyvägran körs samma anrop om på en reservmodell.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: SYSTEM,
    messages: [
      {
        role: 'user',
        content: analysisInput(business, history, turns, metrics),
      },
    ],
    output_config: {
      effort: 'high',
      format: betaZodOutputFormat(AnalysisSchema),
    },
  })

  if (response.stop_reason === 'refusal') {
    throw new Error('Modellen avböjde att analysera samtalet')
  }
  if (response.stop_reason === 'max_tokens' || !response.parsed_output) {
    throw new Error('Analysen blev ofullständig')
  }

  const analysis = normalize(response.parsed_output)
  // Med historik i underlaget: behåll bara det som belägg i just det här samtalet.
  return history ? groundAnalysis(analysis, turns) : analysis
}
