import type { CallRow } from '@/types'

/** Ett bolag att kontakta, med varför och var tipset kom ifrån. */
export interface Prospect {
  id: string
  company: string
  source: 'referral' | 'lookalike' | 'manual'
  relation: string | null
  why: string
  quote: string | null
  /** Samtalet där bolaget nämndes, och kunden som nämnde det. */
  fromCallId: string | null
  fromCustomer: string | null
  seller: string | null
  industry: string | null
  fit: number
  opener: string
  status: 'new' | 'contacted' | 'meeting' | 'dismissed'
}

export const RELATION_LABELS: Record<string, string> = {
  partner: 'Samarbetspartner',
  sister_company: 'Systerbolag',
  customer: 'Kundens kund',
  supplier: 'Leverantör',
  peer: 'Samma bransch',
  competitor_user: 'Använder en konkurrent',
}

export interface IdealProfile {
  basis: number
  industries: { name: string; count: number }[]
  avgValue: number
  products: string[]
  needs: string[]
  objections: string[]
  quotes: { text: string; customer: string }[]
}

const won = (c: CallRow) => c.lead_status === 'won' || (c.score ?? 0) >= 75
const top = <T,>(xs: T[], n: number) => {
  const counts = new Map<T, number>()
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
}

/**
 * Vem som köper: byggs av samtalen som blev affärer eller som är nära.
 * Branscher, storlek, behov och kundernas egna ord.
 */
export function idealProfile(calls: CallRow[]): IdealProfile {
  const base = calls.filter((c) => c.status === 'done' && c.analysis && won(c))
  const a = base.map((c) => c.analysis!)
  return {
    basis: base.length,
    industries: top(a.map((x) => x.industry).filter(Boolean) as string[], 4).map(([name, count]) => ({ name, count })),
    avgValue: base.length ? base.reduce((s, c) => s + (c.deal_value ?? 0), 0) / base.length : 0,
    products: top(a.flatMap((x) => x.products ?? []), 3).map(([p]) => p),
    needs: top(
      a.flatMap((x) => x.signals.filter((s) => s.type !== 'churn_risk' && s.type !== 'missed_close').map((s) => s.explanation)),
      4,
    ).map(([n]) => n),
    objections: top(a.flatMap((x) => x.objections ?? []), 3).map(([o]) => o),
    quotes: base
      .flatMap((c) =>
        c.analysis!.signals
          .filter((s) => s.type === 'buying_signal' || s.type === 'upsell')
          .map((s) => ({ text: s.quote, customer: c.analysis!.customer_name || c.analysis!.company || '' })),
      )
      .slice(0, 3),
  }
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9åäö]+/g, '-')

/**
 * Ett första mejl som bygger på varför bolaget kom upp. Kunden som tipsade
 * nämns aldrig vid namn: det får säljaren lägga till om kunden sagt ja.
 */
export function openerFor(p: Pick<Prospect, 'company' | 'relation' | 'fromCustomer' | 'industry'>) {
  const branch = p.industry ? `inom ${p.industry.toLowerCase()}` : 'i er bransch'
  switch (p.relation) {
    case 'sister_company':
      return 'Hej! Vi hjälper redan er systerverksamhet med telefonin och hörde att ert avtal också är på väg att löpa ut. Ska jag skicka en jämförelse, eller tar vi tio minuter nästa vecka?'
    case 'partner':
    case 'supplier':
    case 'customer':
      return 'Hej! Vi jobbar redan med ett av bolagen ni gör många jobb ihop med, och de nämnde att ni brottas med samma sak med telefonin som de gjorde. Är det värt tio minuter nästa vecka att se om vi kan lösa det för er också?'
    case 'peer':
      return `Hej! Vi jobbar med flera bolag ${branch}, och vi hörde att ni kommit långt med inspelade samtal. Vi skulle gärna höra hur ni gjort, och visa hur andra i branschen tagit nästa steg. Tio minuter nästa vecka?`
    default:
      return `Hej! Vi jobbar med flera bolag ${branch} som vuxit snabbt, och det vi hör oftast är att telefonin inte hänger med när fler börjar. Är det värt tio minuter nästa vecka att se om det gäller er också?`
  }
}

/** Tips ur samtalen: bolag som kunderna själva nämnt. Det varmaste som finns, eftersom någon redan pekat ut dem. */
export function referralProspects(calls: CallRow[], profile: IdealProfile): Prospect[] {
  return calls
    .filter((c) => c.status === 'done' && c.analysis?.referrals?.length)
    .flatMap((c) =>
      (c.analysis!.referrals ?? []).map((r) => {
        const p = {
          company: r.company,
          relation: r.relation,
          fromCustomer: c.analysis!.customer_name || c.analysis!.company,
          industry: c.analysis!.industry ?? null,
        }
        const sameIndustry = profile.industries.some((i) => i.name === p.industry)
        return {
          id: `ref-${c.id}-${slug(r.company)}`,
          source: 'referral' as const,
          why: r.why,
          quote: r.quote,
          fromCallId: c.id,
          seller: c.seller_name,
          fit: Math.min(97, 62 + (r.relation === 'sister_company' ? 25 : r.relation === 'peer' ? 18 : 12) + (sameIndustry ? 6 : 0)),
          opener: openerFor(p),
          status: 'new' as const,
          ...p,
        }
      }),
    )
    .sort((a, b) => b.fit - a.fit)
}
