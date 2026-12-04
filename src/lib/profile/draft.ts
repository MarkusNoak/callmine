import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { ProfileSchema, type BusinessProfile } from './types'

const SYSTEM = `Du fyller i en verksamhetsprofil åt ett svenskt bolag som ska använda Callmine, ett verktyg som hittar missade affärer i säljsamtal.

Läs bolagets webbplats med web_fetch: startsidan och, om de finns, sidor om produkter, priser och om oss. Högst fem sidor.

Regler:
- Ta bara med det som står på webbplatsen eller rimligen följer av den. Hitta inte på priser: står inget pris, sätt 0.
- Signalfraserna ska vara saker en kund till just det här bolaget kan säga i ett samtal, på vardaglig svenska.
- Tonläget ska spegla hur webbplatsen skriver till kunderna.
- Skriv på svenska, kort och konkret.`

/**
 * Ett första utkast till profilen från bolagets webbplats. Sidorna hämtas av
 * Anthropic, inte av vår server, så att adressen inte kan användas för att nå
 * interna system.
 */
export async function draftProfileFromUrl(url: string): Promise<BusinessProfile> {
  const client = new Anthropic()
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [
    { role: 'user', content: `Bolagets webbplats: ${url}\n\nFyll i profilen utifrån webbplatsen.` },
  ]
  // Verktygsloopen på servern kan pausa; då skickas svaret tillbaka och den fortsätter där den var.
  for (let round = 0; round < 4; round++) {
    const res = await client.beta.messages.parse({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      thinking: { type: 'adaptive' },
      system: SYSTEM,
      tools: [{ type: 'web_fetch_20260209', name: 'web_fetch', max_uses: 5 }],
      messages,
      output_config: { effort: 'medium', format: betaZodOutputFormat(ProfileSchema) },
    })
    if (res.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: res.content })
      continue
    }
    if (res.stop_reason === 'refusal') throw new Error('Webbplatsen kunde inte läsas')
    if (!res.parsed_output) throw new Error('Utkastet blev ofullständigt')
    return { ...res.parsed_output, website: res.parsed_output.website || url }
  }
  throw new Error('Det tog för lång tid att läsa webbplatsen')
}
