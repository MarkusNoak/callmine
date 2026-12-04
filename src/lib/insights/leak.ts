import type { Analysis } from '@/lib/analyze'
import type { CallRow } from '@/types'

/**
 * Var pengarna läcker: alla samtal, samtal med signal, uppföljda och vunna.
 * Vid varje steg räknas det som faller bort i kronor, med en orsak på
 * vanlig svenska. Rena funktioner, inget hämtas här.
 */

type SignalType = Analysis['signals'][number]['type']

/** Förlorat, står på spel, fortfarande öppet, eller utan värde (samtal utan signal). */
export type LeakKind = 'lost' | 'risk' | 'open' | 'none'
export type StageKey = 'calls' | 'signal' | 'followed' | 'won'

export interface LeakStage {
  key: StageKey
  label: string
  note: string
  count: number
  /** Kronor i steget. Samtal utan signal har inget värde, så första steget har samma värde som det andra. */
  value: number
}

export interface Leak {
  key: string
  from: Exclude<StageKey, 'won'>
  kind: LeakKind
  label: string
  count: number
  value: number
  /** Samtal i läckan som saknar uppskattat värde. */
  unvalued: number
  /** Orsaken utan belopp, t.ex. "ingen följde upp". */
  cause: string
  /** Hela meningen, t.ex. "1,2 mkr försvann här: ingen följde upp". */
  sentence: string
}

export interface LeakFlow {
  stages: LeakStage[]
  leaks: Leak[]
  /** Förlorat för gott: avfärdat, förlorat, eller aldrig uppföljt på över en månad. */
  lost: number
  /** Inte förlorat än, men ingen rör det. */
  atRisk: number
  /** Rubriktalet: förlorat plus på spel. */
  total: number
  /** Allt värde samtalen visade. */
  base: number
}

/** En hink i flödet, innan orden sätts. Exemplet på startsidan fylls i för hand. */
export interface Bucket {
  count: number
  value: number
  unvalued?: number
  /** Den signal som bär mest av värdet. */
  top?: SignalType
  /** Andel av värdet som är äldre än gränsen för att räknas som förlorat. */
  oldShare?: number
}

export interface LeakTally {
  calls: number
  silent: number
  signal: Bucket
  /** Säljsignaler som ingen följt upp. */
  ignored: Bucket
  /** Kunder på väg att lämna som ingen ringt. */
  churn: Bucket
  dismissed: Bucket
  followed: Bucket
  lost: Bucket
  /** Kontaktade men orörda för länge. */
  stalled: Bucket
  open: Bucket
  won: Bucket
}

const DAY = 86_400_000
/** Ett lead som ingen rört på en månad räknas som förlorat, inte bara på spel. */
export const FORGOTTEN_DAYS = 30
/** En kontaktad affär utan rörelse på två veckor har fastnat. */
export const STALLED_DAYS = 14

const PRIORITY: SignalType[] = ['churn_risk', 'missed_close', 'buying_signal', 'upsell', 'cross_sell']

/** Samtalets viktigaste signal: churnrisk först, sedan missat avslut, köpsignal och merförsäljning. */
const mainSignal = (c: CallRow): SignalType | undefined => {
  const types = new Set(c.analysis?.signals.map((s) => s.type))
  return PRIORITY.find((t) => types.has(t))
}

/** Säljarens värde om det finns, annars analysens uppskattning. Inget påhittat. */
export const callValue = (c: CallRow) => c.deal_value ?? c.analysis?.estimated_value_sek ?? 0

function bucket(calls: CallRow[], age?: (c: CallRow) => number, limit = 0): Bucket {
  const value = calls.reduce((s, c) => s + callValue(c), 0)
  const by = new Map<SignalType, { value: number; count: number }>()
  for (const c of calls) {
    const t = mainSignal(c)
    if (!t) continue
    const e = by.get(t) ?? { value: 0, count: 0 }
    e.value += callValue(c)
    e.count += 1
    by.set(t, e)
  }
  const top = [...by.entries()].sort((a, b) => b[1].value - a[1].value || b[1].count - a[1].count)[0]?.[0]
  const old = age ? calls.filter((c) => age(c) > limit).reduce((s, c) => s + callValue(c), 0) : 0
  return {
    count: calls.length,
    value,
    unvalued: calls.filter((c) => callValue(c) <= 0).length,
    top,
    oldShare: value > 0 ? old / value : 0,
  }
}

/** Sorterar samtalen i flödets hinkar. */
export function tallyLeak(calls: CallRow[], now: Date = new Date()): LeakTally {
  const t = now.getTime()
  const done = calls.filter((c) => c.status === 'done')
  const withSignal = done.filter((c) => (c.analysis?.signals.length ?? 0) > 0)
  const isChurn = (c: CallRow) => mainSignal(c) === 'churn_risk'
  const sinceFound = (c: CallRow) => (t - new Date(c.created_at).getTime()) / DAY
  const sinceMoved = (c: CallRow) => (t - new Date(c.lead_status_changed_at ?? c.created_at).getTime()) / DAY

  const untouched = withSignal.filter((c) => c.lead_status === 'new')
  // "Följdes upp" betyder att statusen flyttats förbi Ny till Kontaktad, Affär eller Ingen affär.
  const followed = withSignal.filter((c) => c.lead_status === 'contacted' || c.lead_status === 'won' || c.lead_status === 'lost')
  const contacted = withSignal.filter((c) => c.lead_status === 'contacted')

  return {
    calls: done.length,
    silent: done.length - withSignal.length,
    signal: bucket(withSignal),
    ignored: bucket(untouched.filter((c) => !isChurn(c)), sinceFound, FORGOTTEN_DAYS),
    churn: bucket(untouched.filter(isChurn), sinceFound, FORGOTTEN_DAYS),
    dismissed: bucket(withSignal.filter((c) => c.lead_status === 'dismissed')),
    followed: bucket(followed),
    lost: bucket(withSignal.filter((c) => c.lead_status === 'lost')),
    stalled: bucket(contacted.filter((c) => sinceMoved(c) > STALLED_DAYS)),
    open: bucket(contacted.filter((c) => sinceMoved(c) <= STALLED_DAYS)),
    won: bucket(withSignal.filter((c) => c.lead_status === 'won')),
  }
}

/** Kort belopp för meningar: "1,2 mkr", "254 tkr", "800 kr". */
export function shortKr(kr: number) {
  if (kr >= 1_000_000) return `${(kr / 1_000_000).toFixed(1).replace('.', ',')} mkr`
  if (kr >= 10_000) return `${Math.round(kr / 1000)} tkr`
  return `${Math.round(kr).toLocaleString('sv-SE')} kr`
}

// Orsaken till att säljsignaler inte blev något, efter den signal som bär mest värde.
const IGNORED_CAUSE: Record<string, [now: string, past: string]> = {
  missed_close: ['kunden ville gå vidare, men ingen har ringt tillbaka än', 'kunden ville gå vidare, men ingen tog nästa steg'],
  buying_signal: ['kunden visade köpvilja, men ingen har hört av sig än', 'kunden visade köpvilja, men ingen följde upp'],
  upsell: ['kunden behöver mer, men ingen har följt upp än', 'kunden behövde mer, men ingen följde upp'],
  cross_sell: ['kunden kan köpa mer, men ingen har följt upp än', 'kunden kunde köpa mer, men ingen följde upp'],
}

const VERB: Record<LeakKind, string> = {
  lost: 'försvann här',
  risk: 'står på spel här',
  open: 'är fortfarande öppet',
  none: '',
}

function leak(key: string, from: Leak['from'], kind: LeakKind, label: string, b: Bucket, cause: string): Leak {
  return {
    key,
    from,
    kind,
    label,
    count: b.count,
    value: b.value,
    unvalued: b.unvalued ?? 0,
    cause,
    sentence: kind === 'none' ? cause : `${shortKr(b.value)} ${VERB[kind]}: ${cause}`,
  }
}

/** Sätter ord på hinkarna och räknar rubriktalet. */
export function buildLeak(t: LeakTally): LeakFlow {
  // Ett orört lead är på spel tills det mesta av värdet legat orört i en månad, då är det förlorat.
  const ageKind = (b: Bucket): LeakKind => ((b.oldShare ?? 0) >= 0.5 ? 'lost' : 'risk')
  const ignoredKind = ageKind(t.ignored)
  const churnKind = ageKind(t.churn)
  const ignoredCause = IGNORED_CAUSE[t.ignored.top ?? 'missed_close'] ?? IGNORED_CAUSE.missed_close

  const leaks: Leak[] = [
    leak('silent', 'calls', 'none', 'Utan signal', { count: t.silent, value: 0 }, 'inget i samtalet tydde på en affär'),
    leak('ignored', 'signal', ignoredKind, 'Ej uppföljd', t.ignored, ignoredCause[ignoredKind === 'lost' ? 1 : 0]),
    leak(
      'churn',
      'signal',
      churnKind,
      'Vill lämna',
      t.churn,
      churnKind === 'lost' ? 'kunden ville lämna och ingen ringde' : 'kunden funderar på att lämna och ingen har ringt än',
    ),
    leak('dismissed', 'signal', 'lost', 'Avfärdade', t.dismissed, 'signalen avfärdades utan att någon ringde'),
    leak('lost', 'followed', 'lost', 'Ingen affär', t.lost, 'följdes upp, men kunden sa nej'),
    leak('stalled', 'followed', 'risk', 'Fastnade', t.stalled, `kontaktad, men inget har hänt på över ${STALLED_DAYS} dagar`),
    leak('open', 'followed', 'open', 'Pågår', t.open, 'följs upp just nu och är inte avgjort'),
  ].filter((l) => l.count > 0)

  const sum = (kind: LeakKind) => leaks.filter((l) => l.kind === kind).reduce((s, l) => s + l.value, 0)
  const lost = sum('lost')
  const atRisk = sum('risk')
  const n = (x: number) => `${x.toLocaleString('sv-SE')} samtal`

  return {
    stages: [
      { key: 'calls', label: 'Alla samtal', note: n(t.calls), count: t.calls, value: t.signal.value },
      { key: 'signal', label: 'Med signal', note: n(t.signal.count), count: t.signal.count, value: t.signal.value },
      { key: 'followed', label: 'Följdes upp', note: n(t.followed.count), count: t.followed.count, value: t.followed.value },
      { key: 'won', label: 'Vunna', note: `${t.won.count} ${t.won.count === 1 ? 'affär' : 'affärer'}`, count: t.won.count, value: t.won.value },
    ],
    leaks,
    lost,
    atRisk,
    total: lost + atRisk,
    base: t.signal.value,
  }
}

/** Hela flödet från samtalslistan. */
export const leakFlow = (calls: CallRow[], now: Date = new Date()) => buildLeak(tallyLeak(calls, now))

/**
 * Påhittat exempel för startsidan: ett säljteam med åtta säljare under ett
 * kvartal. Ungefär var åttonde samtal har en signal, och ungefär var sjätte
 * krona i signalerna blir affär.
 */
export const EXAMPLE_LEAK: LeakFlow = buildLeak({
  calls: 2400,
  silent: 2090,
  signal: { count: 310, value: 4_650_000 },
  ignored: { count: 120, value: 1_200_000, top: 'missed_close', oldShare: 0.7 },
  churn: { count: 14, value: 640_000, top: 'churn_risk', oldShare: 0.2 },
  dismissed: { count: 38, value: 310_000 },
  followed: { count: 138, value: 2_500_000 },
  lost: { count: 52, value: 860_000 },
  stalled: { count: 21, value: 390_000 },
  open: { count: 25, value: 470_000 },
  won: { count: 40, value: 780_000 },
})
