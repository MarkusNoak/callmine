import Anthropic from '@anthropic-ai/sdk'
import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getCall, isDemo, listCalls } from '@/lib/data'
import { answer, briefing, type NovaAction } from '@/lib/nova/engine'
import { toNovaLeads } from '@/lib/nova/data'

export const maxDuration = 60

const SYSTEM = `Du är Nova, säljassistenten i Callmine. Callmine lyssnar på säljsamtal och mejl, hittar affärer som missades och låter agenter ta nästa steg.

Svara på svenska, kort och talbart: två till tre meningar, inga listor med fler än tre punkter, inga rubriker eller markdown. Svaret kan läsas upp.
Använd verktygen för att hämta fakta. Hitta aldrig på namn, belopp eller citat.
Du utför inga åtgärder själv. När något bör göras, föreslå det med propose_action så att användaren kan trycka på knappen. Säg aldrig att något är skickat eller bokat.
Prioritera det som ger affär: vem som ska ringas, vad kunden sa, vad som står på spel.`

type Message = { role: 'user' | 'assistant'; content: string }

export async function POST(request: Request) {
  const { question, history = [] } = (await request.json().catch(() => ({}))) as { question?: string; history?: Message[] }
  const calls = await listCalls()
  const leads = toNovaLeads(calls)

  if (!question?.trim()) return NextResponse.json(briefing(leads))
  if (isDemo() || !process.env.ANTHROPIC_API_KEY) return NextResponse.json(answer(question, leads))

  const actions: NovaAction[] = []
  const tools = [
    betaZodTool({
      name: 'list_leads',
      description: 'Listar leads med kund, säljare, värde i kronor, chans i procent, starkaste signal och status. Sorterat på chans.',
      inputSchema: z.object({
        status: z.enum(['open', 'won', 'lost', 'all']).describe('open = nya och kontaktade'),
        seller: z.string().optional().describe('Bara den här säljarens leads'),
      }),
      run: async ({ status, seller }) =>
        JSON.stringify(
          leads
            .filter((l) => status === 'all' || (status === 'open' ? ['new', 'contacted'].includes(l.status) : l.status === status))
            .filter((l) => !seller || (l.seller ?? '').toLowerCase().includes(seller.toLowerCase()))
            .sort((a, b) => b.score - a.score)
            .slice(0, 25),
        ),
    }),
    betaZodTool({
      name: 'get_lead',
      description: 'Hela analysen av ett samtal: sammanfattning, alla signaler med citat, invändningar, konkurrenter, förslag på öppning och nästa steg.',
      inputSchema: z.object({ id: z.string() }),
      run: async ({ id }) => {
        const call = await getCall(id)
        if (!call?.analysis) return 'Hittades inte.'
        const { analysis: a } = call
        return JSON.stringify({
          summary: a.summary,
          why: a.why_lead,
          signals: a.signals,
          objections: a.objections,
          competitors: a.competitors,
          products: a.products,
          opener: a.suggested_opener,
          close: a.suggested_close,
          value_basis: a.value_basis,
        })
      },
    }),
    betaZodTool({
      name: 'propose_action',
      description: 'Föreslår en åtgärd som visas som en knapp. open öppnar leadet (anchor "offert" öppnar offerten), call ringer kunden, slack skickar en text till säljaren.',
      inputSchema: z.object({
        kind: z.enum(['open', 'call', 'slack']),
        label: z.string().describe('Kort knapptext, t.ex. "Ring Anna"'),
        lead_id: z.string(),
        anchor: z.enum(['offert', 'dela']).optional(),
        text: z.string().optional().describe('Meddelandet, för slack'),
      }),
      run: async ({ kind, label, lead_id, anchor, text }) => {
        const lead = leads.find((l) => l.id === lead_id)
        if (!lead) return 'Okänt lead.'
        if (kind === 'call' && !lead.phone) return 'Inget telefonnummer finns.'
        actions.push(
          kind === 'call'
            ? { kind, label, tel: lead.phone! }
            : kind === 'slack'
              ? { kind, label, callId: lead.id, text: text ?? label }
              : { kind, label, callId: lead.id, anchor },
        )
        return 'Knappen visas för användaren.'
      },
    }),
  ]

  try {
    const client = new Anthropic()
    const final = await client.beta.messages.toolRunner({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'low' },
      system: SYSTEM,
      tools,
      max_iterations: 6,
      messages: [...history.slice(-8), { role: 'user', content: question }],
    })
    const reply = final.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join(' ')
      .trim()
    return NextResponse.json({ reply: reply || 'Jag hittade inget svar på det.', actions: actions.slice(0, 3) })
  } catch (err) {
    console.error('Nova:', err)
    return NextResponse.json(answer(question, leads))
  }
}
