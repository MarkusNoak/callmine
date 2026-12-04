import type { Call } from '@/types'

/**
 * Bästa tiden att ringa: när på veckan kunderna oftast ger köpsignaler.
 * Rena funktioner. Samtalen räknas per veckodag och timme i svensk tid,
 * och en träff är ett samtal med köpsignal eller merförsäljning.
 */

export type BestTimeCall = Pick<Call, 'created_at' | 'analysis'>

/** Signaler som räknas som att kunden ville köpa något. */
const HIT_TYPES = new Set(['buying_signal', 'upsell', 'cross_sell'])

/** Måndag först. */
export const DAY_SHORT = ['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön']
export const DAY_PLURAL = ['Måndagar', 'Tisdagar', 'Onsdagar', 'Torsdagar', 'Fredagar', 'Lördagar', 'Söndagar']

/** Timmarna i rutnätet: samtal som börjar 08:00–17:59. */
export const FIRST_HOUR = 8
export const LAST_HOUR = 17

/** Färre samtal än så i rutnätet ger ingen karta alls. */
export const MIN_TOTAL = 20
/** Minsta antal samtal för att en ruta ska kunna bli bäst. */
export const MIN_CELL = 3
/** Minsta antal samtal i tvåtimmarsfönstret som sammanfattningen bygger på. */
export const MIN_WINDOW = 6

export interface Slot {
  /** 0 = måndag … 6 = söndag. */
  day: number
  hour: number
  calls: number
  hits: number
}

export interface Cell extends Slot {
  /** Andel samtal med köpsignal, 0–1. */
  rate: number
  /** Ljusstyrka i kartan, 0–1: andel relativt den bästa rutan, med kontrast, dämpad när underlaget är tunt. */
  level: number
  best: boolean
}

export interface Window {
  day: number
  from: number
  to: number
  calls: number
  hits: number
  rate: number
  /** Gånger snittet. */
  ratio: number
}

export interface BestTime {
  days: number[]
  hours: number[]
  /** Rad för rad: days × hours. */
  cells: Cell[]
  total: number
  hits: number
  rate: number
  /** Samtal utanför rutnätets timmar. De räknas inte. */
  outside: number
  best: Cell | null
  window: Window | null
  summary: string
  enough: boolean
}

const key = (day: number, hour: number) => `${day}:${hour}`

const WEEKDAY_INDEX: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }

const stockholm = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Stockholm',
  weekday: 'short',
  hour: '2-digit',
  hourCycle: 'h23',
})

/** Veckodag (måndag = 0) och timme i Europe/Stockholm. */
export function stockholmSlot(iso: string | Date): { day: number; hour: number } | null {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const parts = stockholm.formatToParts(d)
  const day = WEEKDAY_INDEX[parts.find((p) => p.type === 'weekday')?.value ?? '']
  const hour = Number(parts.find((p) => p.type === 'hour')?.value)
  if (day == null || Number.isNaN(hour)) return null
  return { day, hour: hour % 24 }
}

export const isHit = (c: BestTimeCall) => (c.analysis?.signals ?? []).some((s) => HIT_TYPES.has(s.type))

/** Räknar analyserade samtal per veckodag och timme. Samtal utan analys hoppas över. */
export function tallySlots(calls: BestTimeCall[]): Slot[] {
  const map = new Map<string, Slot>()
  for (const c of calls) {
    if (!c.analysis) continue
    const at = stockholmSlot(c.created_at)
    if (!at) continue
    const s = map.get(key(at.day, at.hour)) ?? { ...at, calls: 0, hits: 0 }
    s.calls += 1
    if (isHit(c)) s.hits += 1
    map.set(key(at.day, at.hour), s)
  }
  return [...map.values()]
}

/** Lägger ihop två räkningar, ruta för ruta. */
export function mergeSlots(...lists: Slot[][]): Slot[] {
  const map = new Map<string, Slot>()
  for (const s of lists.flat()) {
    const prev = map.get(key(s.day, s.hour)) ?? { day: s.day, hour: s.hour, calls: 0, hits: 0 }
    map.set(key(s.day, s.hour), { ...prev, calls: prev.calls + s.calls, hits: prev.hits + s.hits })
  }
  return [...map.values()]
}

// Liten deterministisk slumpgenerator (mulberry32), så att demon ser likadan ut varje gång.
function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Påhittat men rimligt underlag för demoläget: ett kvartal med vardagssamtal,
 * med toppar tisdag–torsdag 9–11 och 14–15, svagare måndag morgon och fredag eftermiddag.
 * Används bara i demoläge.
 */
export function syntheticSlots(seed = 20261204): Slot[] {
  const rand = seeded(seed)
  const out: Slot[] = []
  for (let day = 0; day < 5; day++) {
    for (let hour = FIRST_HOUR; hour <= LAST_HOUR; hour++) {
      // Volym: färre samtal första timmen, vid lunch och sist på dagen.
      const volume = hour === 12 ? 0.45 : hour === FIRST_HOUR || hour === LAST_HOUR ? 0.6 : 1
      const calls = Math.round((5 + rand() * 4) * volume)
      let rate = 0.17 + rand() * 0.06
      const midweek = day >= 1 && day <= 3
      if (midweek && (hour === 9 || hour === 10)) rate += day === 1 ? 0.22 : 0.18
      if (midweek && hour === 14) rate += 0.17
      if (day === 0 && hour < 10) rate -= 0.07
      if (day === 4 && hour >= 14) rate -= 0.08
      if (hour === 12) rate -= 0.05
      const hits = Math.max(0, Math.min(calls, Math.round(calls * rate + (rand() - 0.5) * 0.8)))
      out.push({ day, hour, calls, hits })
    }
  }
  return out
}

const decimal = (x: number) => x.toFixed(1).replace('.', ',')

/** En mening om det bästa tvåtimmarsfönstret jämfört med snittet. */
export function describeWindow(w: Window | null): string {
  if (!w || w.ratio < 1.15) return 'Köpsignalerna fördelar sig jämnt över veckan. Ingen tid sticker ut ännu.'
  const when = `${DAY_PLURAL[w.day]} ${w.from}–${w.to}`
  if (w.ratio >= 2.3) return `${when} ger ${decimal(w.ratio)} gånger så många köpsignaler per samtal som snittet`
  if (w.ratio >= 1.85) return `${when} ger dubbelt så många köpsignaler per samtal som snittet`
  return `${when} ger ${Math.round((w.ratio - 1) * 100)} % fler köpsignaler per samtal än snittet`
}

/** Bygger kartan: rutor, bästa ruta, bästa tvåtimmarsfönster och sammanfattning. */
export function bestTime(slots: Slot[], opts: { minTotal?: number } = {}): BestTime {
  const minTotal = opts.minTotal ?? MIN_TOTAL
  const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i)
  const inGrid = (s: Slot) => s.hour >= FIRST_HOUR && s.hour <= LAST_HOUR
  const grid = slots.filter(inGrid)
  const outside = slots.filter((s) => !inGrid(s)).reduce((n, s) => n + s.calls, 0)

  // Helgen visas bara om det finns samtal då.
  // Helgen får en rad först när den har några samtal, inte för ett enstaka.
  const weekend = [5, 6].filter((d) => grid.filter((s) => s.day === d).reduce((n, s) => n + s.calls, 0) >= 5)
  const days = [0, 1, 2, 3, 4, ...weekend]

  const lookup = new Map(grid.map((s) => [key(s.day, s.hour), s]))
  const total = grid.reduce((n, s) => n + s.calls, 0)
  const hits = grid.reduce((n, s) => n + s.hits, 0)
  const rate = total ? hits / total : 0

  const raw = days.flatMap((day) =>
    hours.map((hour) => {
      const s = lookup.get(key(day, hour))
      const calls = s?.calls ?? 0
      const h = s?.hits ?? 0
      return { day, hour, calls, hits: h, rate: calls ? h / calls : 0 }
    }),
  )

  const eligible = raw.filter((c) => c.calls >= MIN_CELL)
  const top = eligible.reduce<(typeof raw)[number] | null>(
    (b, c) => (!b || c.rate > b.rate || (c.rate === b.rate && c.calls > b.calls) ? c : b),
    null,
  )
  const maxRate = Math.max(...raw.filter((c) => c.calls > 0).map((c) => c.rate), 0)

  const cells: Cell[] = raw.map((c) => ({
    ...c,
    // Upphöjt, så att toppar lyser och vardagsbruset ligger lågt.
    level: maxRate > 0 && c.calls > 0 ? (c.rate / maxRate) ** 1.6 * Math.min(1, c.calls / MIN_CELL) : 0,
    best: top != null && top.hits > 0 && c.day === top.day && c.hour === top.hour,
  }))

  // Tvåtimmarsfönster per dag, så att sammanfattningen säger något om en hel förmiddag och inte en slumpruta.
  let window: Window | null = null
  if (rate > 0) {
    for (const day of days) {
      for (const hour of hours.slice(0, -1)) {
        const pair = [lookup.get(key(day, hour)), lookup.get(key(day, hour + 1))]
        const calls = pair.reduce((n, s) => n + (s?.calls ?? 0), 0)
        const h = pair.reduce((n, s) => n + (s?.hits ?? 0), 0)
        if (calls < MIN_WINDOW) continue
        const r = h / calls
        if (!window || r > window.rate || (r === window.rate && calls > window.calls)) {
          window = { day, from: hour, to: hour + 2, calls, hits: h, rate: r, ratio: r / rate }
        }
      }
    }
  }

  const enough = total >= minTotal
  return {
    days,
    hours,
    cells,
    total,
    hits,
    rate,
    outside,
    best: cells.find((c) => c.best) ?? null,
    window,
    summary: describeWindow(window),
    enough,
  }
}
