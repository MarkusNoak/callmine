/**
 * Paketen. Priserna är utgångsläget och ändras här. Stripe-priset för varje
 * paket pekas ut med en miljövariabel, så att samma kod fungerar i test och skarpt.
 */
export interface Plan {
  id: 'start' | 'team' | 'foretag'
  name: string
  price: number | null // kr per säljare och månad, null betyder offert
  lede: string
  features: string[]
  priceEnv?: string
  highlight?: boolean
}

export const PLANS: Plan[] = [
  {
    id: 'start',
    name: 'Start',
    price: 490,
    lede: 'För team som vill se vad som finns i samtalen.',
    features: ['Analys av alla samtal', 'Ringlista med öppningsfras', 'Slack- eller mejlnotis', 'Veckorapport', 'Upp till 10 säljare'],
    priceEnv: 'STRIPE_PRICE_START',
  },
  {
    id: 'team',
    name: 'Team',
    price: 890,
    lede: 'Agenterna gör uppföljningen åt säljarna.',
    features: ['Allt i Start', 'Alla agenter: mejl, offert, CRM och bokning', 'Coach och mönster i samtalen', 'Prospektering ur samtalen', 'Månadsprognos'],
    priceEnv: 'STRIPE_PRICE_TEAM',
    highlight: true,
  },
  {
    id: 'foretag',
    name: 'Företag',
    price: null,
    lede: 'För större säljorganisationer med egna krav.',
    features: ['Allt i Team', 'Egen lagringstid och DPA', 'SSO', 'Egna integrationer', 'Kontaktperson hos oss'],
  },
]

export const planById = (id: string) => PLANS.find((p) => p.id === id)
