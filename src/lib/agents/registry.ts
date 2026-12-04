import type { AgentId } from '@/types'

export interface AgentDefinition {
  id: AgentId
  name: string
  description: string
  trigger: string
  /** Kopplingen som krävs, i klartext för gränssnittet. */
  needs: string
  defaultEnabled: boolean
  /** Agenter som inte är byggda än visas, men går inte att slå på. */
  ready: boolean
}

/** Agenterna i den ordning de körs efter ett samtal. */
export const AGENTS: AgentDefinition[] = [
  {
    id: 'crm',
    name: 'CRM-agent',
    description:
      'Loggar samtalet på kontakten och skapar en affär med uppskattat värde när samtalet är ett lead.',
    trigger: 'Efter varje samtal',
    needs: 'CRM',
    defaultEnabled: true,
    ready: true,
  },
  {
    id: 'followup',
    name: 'Uppföljning',
    description:
      'Skriver ett uppföljningsmejl utifrån det kunden bad om. Inget skickas förrän säljaren godkänt.',
    trigger: 'När ett lead skapas',
    needs: 'Ingen',
    defaultEnabled: true,
    ready: true,
  },
  {
    id: 'slack',
    name: 'Ping i Slack',
    description:
      'Skickar leadet till säljaren i Slack med vad kunden sa, värdet och hur samtalet ska öppnas.',
    trigger: 'När ett lead skapas',
    needs: 'Slack',
    defaultEnabled: true,
    ready: true,
  },
  {
    id: 'quote',
    name: 'Offert-agent',
    description:
      'Gör en offert med rader och priser när kunden ber om en, redo att skickas för signering via CRM:et.',
    trigger: 'Kunden vill ha offert',
    needs: 'Ingen',
    defaultEnabled: true,
    ready: true,
  },
  {
    id: 'churn',
    name: 'Churnlarm',
    description:
      'Larmar ansvarig chef direkt när en kund låter som att den kan lämna, med citatet och värdet som står på spel.',
    trigger: 'Vid risk att kunden lämnar',
    needs: 'Slack',
    defaultEnabled: true,
    ready: true,
  },
  {
    id: 'nudge',
    name: 'Påminnelse',
    description:
      'Påminner säljaren om leads som legat orörda i två dagar, med det bästa sättet att öppna samtalet.',
    trigger: 'Varje morgon',
    needs: 'Slack',
    defaultEnabled: true,
    ready: true,
  },
  {
    id: 'briefing',
    name: 'Morgonbrief',
    description:
      'Skickar teamet en kort brief varje morgon: vad som hittades igår, vem som ska ringas först och vad som står på spel.',
    trigger: 'Vardagar 07:45',
    needs: 'Slack',
    defaultEnabled: false,
    ready: true,
  },
  {
    id: 'coach',
    name: 'Säljcoach',
    description:
      'Ger säljaren ett konkret tips om vad som kunde ha gjorts annorlunda i samtalet.',
    trigger: 'Efter varje samtal',
    needs: 'Ingen',
    defaultEnabled: false,
    ready: true,
  },
  {
    id: 'mail',
    name: 'Mejlanalys',
    description:
      'Läser säljarnas inkorgar och hittar köpsignaler och obesvarade frågor, kopplat till rätt kund.',
    trigger: 'Varje nytt mejl',
    needs: 'Google Workspace',
    defaultEnabled: false,
    ready: true,
  },
  {
    id: 'booking',
    name: 'Bokning',
    description: 'Föreslår lediga tider ur säljarens kalender när kunden vill ses, och bokar när säljaren godkänt.',
    trigger: 'När kunden vill ses',
    needs: 'Google Workspace',
    defaultEnabled: false,
    ready: true,
  },
]

export const agentById = (id: string) => AGENTS.find((a) => a.id === id)
