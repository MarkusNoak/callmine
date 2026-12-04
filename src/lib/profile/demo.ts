import type { BusinessProfile } from './types'

/** Exempelbolaget i demodatan: säljaren i samtalen ringer från Nordvox. Påhittat. */
export const DEMO_PROFILE: BusinessProfile = {
  company: 'Nordvox',
  website: 'nordvox.se',
  industry: 'Företagstelefoni',
  offering: 'Mobil växel, samtalsinspelning och kontaktcenter för små och medelstora bolag i Sverige.',
  products: [
    { name: 'Mobil växel', price: 1200, unit: 'år', per_user: true, note: 'Grundabonnemang per användare' },
    { name: 'Samtalsinspelning', price: 600, unit: 'år', per_user: true, note: 'Tillval, lagras i EU' },
    { name: 'Kontaktcenter', price: 290, unit: 'månad', per_user: true, note: 'Köer, statistik och chatt' },
    { name: 'Uppstart', price: 4900, unit: 'projekt', per_user: false, note: 'Engångsavgift för portering och utbildning' },
  ],
  signals: [
    { phrase: 'nyanställda', kind: 'upsell' },
    { phrase: 'nytt kontor', kind: 'upsell' },
    { phrase: 'spela in samtal', kind: 'cross_sell' },
    { phrase: 'vad kostar det', kind: 'buying_signal' },
    { phrase: 'offert', kind: 'buying_signal' },
    { phrase: 'byta operatör', kind: 'churn_risk' },
    { phrase: 'billigare hos', kind: 'churn_risk' },
  ],
  icp: { industries: ['Bygg och hantverk', 'Fastighetsservice', 'Redovisning', 'Vård'], size: '5–150 anställda', regions: ['Sverige'] },
  tone: {
    address: 'du',
    style: 'personlig',
    signoff: 'Hälsningar',
    avoid: 'Fackord som "SIP-trunk" och "PBX"',
    example: 'Hej Peter, tack för pratet! Här kommer offerten vi pratade om. Säg till om något ska ändras.',
  },
}
