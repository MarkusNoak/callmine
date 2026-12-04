import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { openerFor, type IdealProfile } from './engine'
import { getBusinessProfile } from '@/lib/profile/store'
import { profileContext } from '@/lib/profile/types'

/**
 * Ett första mejl till ett nytt bolag, på kundernas eget språk. Med Claude om
 * nyckel finns, annars en mall som bygger på profilen.
 */
export async function writeOpener(input: { company: string; note: string; industry: string | null }, profile: IdealProfile) {
  const fallback = openerFor({ company: input.company, relation: null, fromCustomer: null, industry: input.industry })
  if (!process.env.ANTHROPIC_API_KEY) return fallback
  try {
    const client = new Anthropic()
    // Bolagets egen profil ger rätt erbjudande och rätt tonläge i första kontakten.
    const business = profileContext(await getBusinessProfile())
    const res = await client.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 2000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'low' },
      system:
        'Du skriver första kontakten från en svensk säljare till ett företag. Högst fyra meningar, sakligt och personligt, utan överdrifter och utan påhittade siffror eller kunder. Bygg på det riktiga kunder sagt, som du får nedan. Avsluta med en enkel fråga om en kort pratstund. Svara bara med texten.',
      messages: [
        {
          role: 'user',
          content: `${business ? `Om oss, säljarens bolag:\n${business}\n\n` : ''}Bolag att kontakta: ${input.company}\nBransch: ${input.industry ?? 'okänd'}\nVad vi vet: ${input.note || 'inget mer'}\n\nVad liknande kunder sagt:\n${profile.quotes.map((q) => `- "${q.text}"`).join('\n') || '- inget'}\nVanligaste behoven:\n${profile.needs.map((n) => `- ${n}`).join('\n') || '- inget'}`,
        },
      ],
    })
    if (res.stop_reason === 'refusal') return fallback
    const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim()
    return text || fallback
  } catch {
    return fallback
  }
}
