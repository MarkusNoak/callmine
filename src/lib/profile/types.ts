import { z } from 'zod'

/**
 * Verksamhetsprofilen: det Callmine behöver veta om kundens eget bolag för att
 * analysen, värdena och texterna ska passa just dem. Samma schema används för
 * att spara, för att validera och för AI:ns utkast från webbadressen.
 */
export const UNITS = ['månad', 'år', 'st', 'timme', 'projekt'] as const
export const SIGNAL_KINDS = ['buying_signal', 'upsell', 'cross_sell', 'churn_risk'] as const

export const ProductSchema = z.object({
  name: z.string().describe('Produktens eller tjänstens namn'),
  price: z.number().describe('Listpris i kronor exklusive moms, 0 om okänt'),
  unit: z.enum(UNITS).describe('Vad priset gäller per'),
  per_user: z.boolean().describe('Sant om priset gäller per användare, licens eller anställd'),
  note: z.string().describe('Kort beskrivning, tom om inget'),
})

export const SignalWordSchema = z.object({
  phrase: z.string().describe('Ord eller fras som kunden kan säga, till exempel "nyanställda" eller "nytt kontor"'),
  kind: z.enum(SIGNAL_KINDS).describe('Vilken sorts signal frasen tyder på'),
})

export const ProfileSchema = z.object({
  company: z.string().describe('Bolagets namn'),
  website: z.string().describe('Webbadress, tom om okänd'),
  industry: z.string().describe('Bransch med några ord'),
  offering: z.string().describe('Vad bolaget säljer och till vem, högst två meningar'),
  products: z.array(ProductSchema).describe('De viktigaste produkterna eller tjänsterna, högst åtta'),
  signals: z.array(SignalWordSchema).describe('Fraser som tyder på affär eller risk för just den här verksamheten, högst tio'),
  icp: z.object({
    industries: z.array(z.string()).describe('Branscher som är bäst kunder'),
    size: z.string().describe('Typisk kundstorlek, till exempel "10–200 anställda"'),
    regions: z.array(z.string()).describe('Områden de säljer i'),
  }),
  tone: z.object({
    address: z.enum(['du', 'ni']).describe('Om kunden tilltalas med du eller ni'),
    style: z.enum(['personlig', 'saklig', 'formell']).describe('Tonläge i mejl och samtal'),
    signoff: z.string().describe('Avslutning i mejl, till exempel "Hälsningar"'),
    avoid: z.string().describe('Ord eller uttryck som inte ska användas, tom om inget'),
    example: z.string().describe('Ett kort exempel på hur bolaget skriver till kunder, tom om okänt'),
  }),
})

export type BusinessProfile = z.infer<typeof ProfileSchema>
export type Product = z.infer<typeof ProductSchema>

export const SIGNAL_KIND_LABELS: Record<(typeof SIGNAL_KINDS)[number], string> = {
  buying_signal: 'Köpsignal',
  upsell: 'Merförsäljning',
  cross_sell: 'Korsförsäljning',
  churn_risk: 'Churnrisk',
}

export const EMPTY_PROFILE: BusinessProfile = {
  company: '',
  website: '',
  industry: '',
  offering: '',
  products: [],
  signals: [],
  icp: { industries: [], size: '', regions: [] },
  tone: { address: 'du', style: 'personlig', signoff: 'Hälsningar', avoid: '', example: '' },
}

/** Hur komplett profilen är, för kom igång och för profilsidan. */
export function completeness(p: BusinessProfile) {
  const parts = [
    !!p.company && !!p.offering,
    p.products.some((x) => x.price > 0),
    p.signals.length >= 3,
    p.icp.industries.length > 0,
    !!p.tone.signoff,
  ]
  return { done: parts.filter(Boolean).length, total: parts.length }
}

/**
 * Profilen som text till AI:n. Kort och konkret: den läggs i varje analys, så
 * den ska inte bli längre än det som faktiskt hjälper.
 */
export function profileContext(p: BusinessProfile) {
  if (!p.company && !p.products.length) return ''
  const kr = (n: number) => `${n.toLocaleString('sv-SE')} kr`
  const lines = [
    `Bolag: ${p.company}${p.industry ? ` (${p.industry})` : ''}`,
    p.offering && `Säljer: ${p.offering}`,
    p.products.length &&
      `Prislista, exklusive moms:\n${p.products
        .map((x) => `- ${x.name}: ${x.price ? `${kr(x.price)} per ${x.per_user ? 'användare och ' : ''}${x.unit}` : 'pris okänt'}${x.note ? `. ${x.note}` : ''}`)
        .join('\n')}`,
    p.signals.length && `Fraser som brukar betyda något i den här verksamheten:\n${p.signals.map((s) => `- "${s.phrase}": ${SIGNAL_KIND_LABELS[s.kind]}`).join('\n')}`,
    p.icp.industries.length && `Bästa kunderna: ${p.icp.industries.join(', ')}${p.icp.size ? `, ${p.icp.size}` : ''}${p.icp.regions.length ? `, i ${p.icp.regions.join(', ')}` : ''}`,
    `Tonläge i mejl och öppningsfraser: tilltala kunden med "${p.tone.address}", ${p.tone.style} ton, avsluta med "${p.tone.signoff}".${p.tone.avoid ? ` Undvik: ${p.tone.avoid}.` : ''}`,
    p.tone.example && `Så här brukar de skriva:\n"${p.tone.example}"`,
  ]
  return lines.filter(Boolean).join('\n\n')
}
