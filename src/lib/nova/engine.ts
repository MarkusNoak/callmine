/**
 * Novas kunskap om säljläget, och svaren när ingen språkmodell är kopplad
 * (exempelläget och förhandsvisningen). Ren TypeScript, utan server- eller
 * React-beroenden, så att samma kod kan köras i webbläsaren.
 */

export interface NovaLead {
  id: string
  customer: string
  company: string | null
  seller: string | null
  value: number
  score: number
  signal: string | null
  quote: string | null
  opener: string | null
  close: string | null
  status: string
  phone: string | null
  churn: boolean
  created: string
}

export type NovaAction =
  | { kind: 'open'; label: string; callId: string; anchor?: string }
  | { kind: 'call'; label: string; tel: string }
  | { kind: 'slack'; label: string; callId: string; text: string }

export interface NovaReply {
  reply: string
  actions: NovaAction[]
}

const money = (n: number) => `${Math.round(n).toLocaleString('sv-SE')} kr`
const open = (ls: NovaLead[]) => ls.filter((l) => l.status === 'new' || l.status === 'contacted').sort((a, b) => b.score - a.score)
const who = (l: NovaLead) => (l.company && l.company !== l.customer ? `${l.customer} på ${l.company}` : l.customer)
/** Citat utan avslutande skiljetecken, så att meningen runt dem blir rätt. */
const cite = (q: string) => `”${q.replace(/[.!?…]+$/, '')}”`
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Leadet som frågan handlar om, om något namn eller bolag nämns. */
export function findLead(q: string, leads: NovaLead[]) {
  const f = fold(q)
  return leads.find((l) =>
    [l.customer, l.company ?? '', ...l.customer.split(' '), ...(l.company ?? '').split(' ')]
      .filter((x) => x.length > 2 && !/^(ab|kb)$/i.test(x))
      .some((x) => f.includes(fold(x))),
  )
}

export function briefing(leads: NovaLead[]): NovaReply {
  const o = open(leads)
  const total = o.reduce((s, l) => s + l.value, 0)
  const top = o[0]
  const risk = leads.filter((l) => l.churn && l.status === 'new')
  const hour = Number(new Date().toLocaleString('sv-SE', { hour: 'numeric', timeZone: 'Europe/Stockholm' }))
  const hi = hour < 10 ? 'God morgon' : hour < 18 ? 'Hej' : 'God kväll'
  if (!top) return { reply: `${hi}. Inga öppna leads just nu. Jag säger till så fort något dyker upp.`, actions: [] }
  return {
    reply:
      `${hi}. Du har ${o.length} leads att ringa, värda ${money(total)}. ` +
      `Börja med ${who(top)}: ${top.score} procents chans${top.value ? `, ungefär ${money(top.value)}` : ''}.` +
      (risk.length ? ` Och håll koll på ${who(risk[0])}, som låter som att de kan lämna.` : ''),
    actions: [
      ...(top.phone ? [{ kind: 'call' as const, label: `Ring ${top.customer.split(' ')[0]}`, tel: top.phone }] : []),
      { kind: 'open', label: 'Öppna leadet', callId: top.id },
    ],
  }
}

/** Svar utan språkmodell: känner igen de vanligaste frågorna. */
export function answer(question: string, leads: NovaLead[]): NovaReply {
  const q = fold(question)
  const lead = findLead(question, leads)
  const o = open(leads)

  if (lead && /offert|pris|kostnad/.test(q)) {
    return {
      reply: `Offerten till ${who(lead)} ligger klar på ${money(lead.value)}, ifylld från samtalet. Kolla raderna och skicka den för signering.`,
      actions: [{ kind: 'open', label: 'Öppna offerten', callId: lead.id, anchor: 'offert' }],
    }
  }
  if (lead && /slack|pinga|skicka|dela|saga till/.test(q)) {
    const text = `Möjlighet: ${who(lead)}, ${money(lead.value)}, ${lead.score} % chans.${lead.quote ? ` ${cite(lead.quote)}` : ''}`
    return {
      reply: `Jag har skrivit ihop det till ${lead.seller ?? 'säljaren'}. Ska jag skicka det i Slack?`,
      actions: [{ kind: 'slack', label: 'Skicka i Slack', callId: lead.id, text }],
    }
  }
  if (lead && /boka|mote|ses|traff/.test(q)) {
    return {
      reply: `${lead.seller ?? 'Säljaren'} har lediga tider på torsdag 10:00, torsdag 14:30 och fredag 09:30. Vill du att jag föreslår dem för ${lead.customer.split(' ')[0]}?`,
      actions: [{ kind: 'open', label: 'Visa leadet', callId: lead.id }],
    }
  }
  if (lead) {
    return {
      reply:
        `${who(lead)}: ${lead.score} procents chans${lead.value ? `, värt ungefär ${money(lead.value)}` : ''}.` +
        (lead.quote ? ` Kunden sa: ${cite(lead.quote)}.` : '') +
        (lead.opener ? ` Öppna med: ${lead.opener}` : ''),
      actions: [
        ...(lead.phone ? [{ kind: 'call' as const, label: 'Ring nu', tel: lead.phone }] : []),
        { kind: 'open', label: 'Öppna leadet', callId: lead.id },
      ],
    }
  }
  if (/churn|lamna|risk|tappa|forlora/.test(q)) {
    const risk = leads.filter((l) => l.churn)
    if (!risk.length) return { reply: 'Ingen kund låter som att den är på väg att lämna just nu.', actions: [] }
    const r = risk[0]
    return {
      reply: `${risk.length === 1 ? 'En kund' : `${risk.length} kunder`} kan vara på väg att lämna. Störst är ${who(r)}, ${money(r.value)}.${r.quote ? ` De sa: ${cite(r.quote)}.` : ''} Jag föreslår att chefen ringer i dag.`,
      actions: [
        { kind: 'slack', label: 'Larma chefen', callId: r.id, text: `Risk att ${who(r)} lämnar (${money(r.value)}).${r.quote ? ` ${cite(r.quote)}` : ''}` },
        { kind: 'open', label: 'Öppna', callId: r.id },
      ],
    }
  }
  if (/pipeline|laget|hur gar|siffr|oversikt|vunnit|vunna|total/.test(q)) {
    const total = o.reduce((s, l) => s + l.value, 0)
    const weighted = o.reduce((s, l) => s + (l.value * l.score) / 100, 0)
    const won = leads.filter((l) => l.status === 'won').reduce((s, l) => s + l.value, 0)
    return {
      reply: `Öppen pipeline är ${money(total)}, eller ${money(weighted)} viktat efter chans. Vunnet från samtalen hittills: ${money(won)}. ${o.length} leads väntar på samtal.`,
      actions: o[0] ? [{ kind: 'open', label: `Ta ${o[0].customer.split(' ')[0]} först`, callId: o[0].id }] : [],
    }
  }
  if (/ring|forst|prioriter|vem|idag|nasta/.test(q)) {
    const top = o.slice(0, 3)
    if (!top.length) return { reply: 'Ringlistan är tom. Snyggt jobbat.', actions: [] }
    return {
      reply: `Ring i den här ordningen: ${top.map((l, i) => `${i + 1}. ${who(l)} (${l.score} %, ${money(l.value)})`).join(', ')}.`,
      actions: top.map((l) => ({ kind: 'open' as const, label: l.customer, callId: l.id })),
    }
  }
  if (/morgon|brief|hej|tjena|hallo|god/.test(q)) return briefing(leads)
  return {
    reply:
      'Jag kan säga vem du ska ringa först, hur pipelinen ser ut, vilka kunder som kan lämna, ta fram offerter, boka möten och pinga säljare. Fråga på, eller håll in mikrofonen och prata.',
    actions: [],
  }
}

export const SUGGESTIONS = ['Vem ska jag ringa först?', 'Hur ser pipelinen ut?', 'Vilka kunder kan lämna?', 'Gör en offert till Peter Wall']
