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
    ready: false,
  },
  {
    id: 'booking',
    name: 'Bokning',
    description: 'Föreslår lediga tider ur säljarens kalender när kunden vill ses.',
    trigger: 'När kunden vill ses',
    needs: 'Google Workspace',
    defaultEnabled: false,
    ready: false,
  },
]

export const agentById = (id: string) => AGENTS.find((a) => a.id === id)
