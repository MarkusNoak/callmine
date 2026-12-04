import { groupCustomers } from '@/lib/customers'
import {
  cityFromPhone,
  cityFromText,
  cityByName,
  GOTLAND,
  MAINLAND,
  MAP_H,
  MAP_W,
  OLAND,
  pathOf,
  project,
  regionFromName,
  SCALE,
  type City,
} from '@/lib/geo/se'
import type { Prospect } from '@/lib/prospect/engine'
import { formatMoney } from '@/lib/utils'
import type { CallRow } from '@/types'

export type MapKind = 'customer' | 'prospect'

/** En kund eller ett bolag på kartan. Utan ort räknas punkten men ritas inte. */
export interface MapPoint {
  id: string
  name: string
  kind: MapKind
  value: number | null
  /** Andra raden i rutan vid hover, t.ex. "Passar 78 %". */
  detail?: string
  city: City | null
}

/** Kunderna med minst en vunnen affär. Orten ur riktnumret, annars ur bolagsnamnet. */
export function customerPoints(calls: CallRow[]): MapPoint[] {
  return groupCustomers(calls)
    .filter((c) => c.events.some((e) => e.status === 'won'))
    .map((c) => {
      const value = c.events.filter((e) => e.status === 'won').reduce((s, e) => s + (e.value ?? 0), 0)
      const city = c.calls.map((x) => cityFromPhone(x.customer_phone)).find(Boolean) ?? cityFromText(c.company)
      return { id: `kund-${c.key}`, name: c.company, kind: 'customer' as const, value: value || null, city }
    })
}

/**
 * Bolagen att kontakta. Orten ur namnet eller motiveringen; ett tips från en
 * kund ärver annars kundens ort, eftersom partner och systerbolag oftast finns
 * nära. Annars ingen ort, aldrig en gissning.
 */
export function prospectPoints(prospects: Prospect[], calls: CallRow[], avgValue = 0): MapPoint[] {
  const phoneOf = new Map(calls.map((c) => [c.id, c.customer_phone]))
  return prospects.map((p) => {
    const own = cityFromText(p.company, p.why)
    const city = own ?? (p.fromCallId ? cityFromPhone(phoneOf.get(p.fromCallId)) : null)
    const parts = [`Passar ${p.fit} %`, avgValue > 0 && `ca ${formatMoney(avgValue)}`, !own && city && p.fromCustomer && `ort via ${p.fromCustomer}`]
    return {
      id: p.id,
      name: p.company,
      kind: 'prospect' as const,
      value: avgValue > 0 ? avgValue : null,
      detail: parts.filter(Boolean).join(' · '),
      city,
    }
  })
}

const COLOR: Record<MapKind, string> = { customer: '#e9d8a6', prospect: '#6ec8e6' }
const NOUN: Record<MapKind, [string, string]> = { customer: ['kund', 'kunder'], prospect: ['bolag', 'bolag'] }
// Storstäderna som svaga riktmärken, så att kartan går att läsa även utan punkter.
const LANDMARKS: { name: string; side: 'l' | 'r' }[] = [
  { name: 'Stockholm', side: 'r' },
  { name: 'Göteborg', side: 'l' },
  { name: 'Malmö', side: 'l' },
  { name: 'Umeå', side: 'r' },
  { name: 'Luleå', side: 'r' },
]

interface Cluster {
  key: string
  kind: MapKind
  city: City
  points: MapPoint[]
  x: number
  y: number
  r: number
}

const plural = (n: number, kind: MapKind) => `${n} ${NOUN[kind][n === 1 ? 0 : 1]}`
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} och ${xs[xs.length - 1]}` : (xs[0] ?? ''))

function topCities(clusters: Cluster[], kind: MapKind) {
  const of = clusters.filter((c) => c.kind === kind).sort((a, b) => b.points.length - a.points.length)
  if (!of.length) return []
  // Två städer om den andra är nästan lika stor, annars bara den största.
  const [a, b] = of
  return b && b.points.length >= Math.max(1, a.points.length * 0.5) ? [a.city.name, b.city.name] : [a.city.name]
}

/** Raderna i rutan vid hover: ort, namn och värde. */
function tipLines(c: Cluster) {
  const n = c.points.length
  const head = n > 1 ? `${c.city.name} · ${plural(n, c.kind)}` : c.city.name
  const names = c.points.slice(0, 3).map((p) => p.name)
  if (n > 3) names.push(`och ${n - 3} till`)
  const total = c.points.reduce((s, p) => s + (p.value ?? 0), 0)
  const value =
    n === 1
      ? (c.points[0].detail ?? (c.points[0].value ? formatMoney(c.points[0].value) : ''))
      : c.kind === 'customer' && total
        ? `${formatMoney(total)} vunnet`
        : c.kind === 'prospect' && total
          ? `ca ${formatMoney(total)} möjligt`
          : ''
  return { head, names, value }
}

/**
 * Sverige som en mörk karta: en prickad yta inom konturen, kunderna som guld
 * och bolagen att kontakta som cyan, samlade per ort. Ren SVG på servern;
 * rutan med namn och värde visas med CSS vid hover eller fokus.
 */
export function SwedenMap({ uid, points, regions = [] }: { uid: string; points: MapPoint[]; regions?: string[] }) {
  const safe = uid.replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (s: string) => `semap-${safe}-${s}`
  const placed = points.filter((p) => p.city)
  const missing = points.length - placed.length

  const groups = new Map<string, MapPoint[]>()
  for (const p of placed) groups.set(`${p.kind}:${p.city!.name}`, [...(groups.get(`${p.kind}:${p.city!.name}`) ?? []), p])
  const both = new Set(
    [...groups.keys()].filter((k) => k.startsWith('customer:') && groups.has(k.replace('customer:', 'prospect:'))).map((k) => k.slice(9)),
  )
  const clusters: Cluster[] = [...groups.entries()]
    .map(([key, pts]) => {
      const { kind, city } = pts[0] as MapPoint & { city: City }
      const [x, y] = project(city.lat, city.lon)
      // Har orten både kunder och bolag står de sida vid sida.
      const dx = both.has(city.name) ? (kind === 'customer' ? -5 : 5) : 0
      return { key, kind, city, points: pts, x: x + dx, y, r: 3 + Math.sqrt(pts.length) * 1.5 }
    })
    // Större kluster först, så att de små ritas ovanpå och går att hovra.
    .sort((a, b) => b.points.length - a.points.length)

  const areas = [...new Map(regions.map(regionFromName).filter((r) => r != null).map((r) => [r.name, r])).values()]
  const prospectTop = topCities(clusters, 'prospect')
  const customerTop = topCities(clusters, 'customer')
  const summary = prospectTop.length
    ? `Flest liknande bolag runt ${list(prospectTop)}`
    : customerTop.length
      ? `Flest kunder runt ${list(customerTop)}`
      : 'Ingen ort att visa än'
  const counts = (kind: MapKind) => {
    const all = points.filter((p) => p.kind === kind)
    return { all: all.length, placed: all.filter((p) => p.city).length }
  }
  const cust = counts('customer')
  const pros = counts('prospect')
  const byCity = [...new Set(clusters.map((c) => c.city.name))]
    .map((name) => ({
      name,
      customers: clusters.find((c) => c.city.name === name && c.kind === 'customer')?.points.length ?? 0,
      prospects: clusters.find((c) => c.city.name === name && c.kind === 'prospect')?.points.length ?? 0,
    }))
    .sort((a, b) => b.prospects + b.customers - (a.prospects + a.customers))
    .slice(0, 5)

  const tips = clusters.map((c) => {
    const tip = tipLines(c)
    const lines = [tip.head, ...tip.names, tip.value].filter(Boolean)
    const w = Math.max(...lines.map((s) => s.length)) * 5.4 + 22
    const h = 16 + (lines.length - 1) * 13 + 4
    const tx = c.x > MAP_W / 2 ? c.x - c.r - 8 - w : c.x + c.r + 8
    const ty = Math.min(MAP_H - h - 4, Math.max(4, c.y - h / 2))
    const label = `${c.city.name}: ${c.points.map((p) => p.name).join(', ')}${tip.value ? `, ${tip.value}` : ''}`
    return { c, tip, w, h, tx, ty, label }
  })

  const lats = [56, 58, 60, 62, 64, 66, 68]
  const lons = [12, 14, 16, 18, 20, 22, 24]

  return (
    <section className="card card-glow semap relative overflow-hidden p-0">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="relative flex justify-center px-4 py-6">
          <svg
            viewBox={`0 0 ${MAP_W} ${MAP_H}`}
            className="semap-svg h-auto w-full max-w-[360px]"
            role="img"
            aria-label={`Karta över Sverige. ${summary}.`}
          >
            <defs>
              <pattern id={id('dots')} width="6" height="6" patternUnits="userSpaceOnUse">
                <circle cx="3" cy="3" r=".75" fill="#fff" fillOpacity=".26" />
              </pattern>
              <linearGradient id={id('tint')} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#6ec8e6" stopOpacity=".1" />
                <stop offset=".55" stopColor="#b9b4ff" stopOpacity=".06" />
                <stop offset="1" stopColor="#e9d8a6" stopOpacity=".1" />
              </linearGradient>
              <clipPath id={id('land')}>
                <path d={pathOf(MAINLAND)} />
                <path d={pathOf(GOTLAND)} />
                <path d={pathOf(OLAND)} />
              </clipPath>
              <filter id={id('glow')} x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" />
              </filter>
              {(['customer', 'prospect'] as const).map((k) => (
                <radialGradient key={k} id={id(`halo-${k}`)}>
                  <stop offset="0" stopColor={COLOR[k]} stopOpacity=".55" />
                  <stop offset=".45" stopColor={COLOR[k]} stopOpacity=".16" />
                  <stop offset="1" stopColor={COLOR[k]} stopOpacity="0" />
                </radialGradient>
              ))}
            </defs>

            {/* Gradnät, som på ett sjökort. */}
            <g className="semap-grid" aria-hidden>
              {lats.map((lat) => {
                const [, y] = project(lat, 0)
                return (
                  <g key={`lat${lat}`}>
                    <line x1="0" x2={MAP_W} y1={y} y2={y} />
                    <text x="6" y={y - 3}>
                      {lat}°
                    </text>
                  </g>
                )
              })}
              {lons.map((lon) => {
                const [x] = project(60, lon)
                return <line key={`lon${lon}`} x1={x} x2={x} y1="0" y2={MAP_H} />
              })}
            </g>

            {/* Landet: en mjuk glöd under, prickarna inom konturen och en tunn kant. */}
            <g aria-hidden>
              <g filter={`url(#${id('glow')})`} opacity=".5">
                {[MAINLAND, GOTLAND, OLAND].map((poly, i) => (
                  <path key={i} d={pathOf(poly)} fill="none" stroke="#b9b4ff" strokeOpacity=".5" strokeWidth="2" />
                ))}
              </g>
              <g clipPath={`url(#${id('land')})`}>
                <rect width={MAP_W} height={MAP_H} fill={`url(#${id('tint')})`} />
                <rect width={MAP_W} height={MAP_H} fill={`url(#${id('dots')})`} />
              </g>
              {[MAINLAND, GOTLAND, OLAND].map((poly, i) => (
                <path key={i} d={pathOf(poly)} className="semap-coast" />
              ))}
            </g>

            {/* Säljområdena ur profilen. */}
            {areas.map((a) => {
              const [x, y] = project(a.lat, a.lon)
              return (
                <g key={a.name} className="semap-area" aria-hidden>
                  <circle cx={x} cy={y} r={a.r * SCALE} />
                  <text x={x} y={y - a.r * SCALE - 4} textAnchor="middle">
                    {a.name}
                  </text>
                </g>
              )
            })}

            {LANDMARKS.map((l) => {
              const c = cityByName(l.name)!
              const [x, y] = project(c.lat, c.lon)
              return (
                <g key={l.name} className="semap-landmark" aria-hidden>
                  <circle cx={x} cy={y} r="1.2" />
                  <text x={x + (l.side === 'r' ? 7 : -7)} y={y + 3} textAnchor={l.side === 'r' ? 'start' : 'end'}>
                    {l.name}
                  </text>
                </g>
              )
            })}

            {/* Punkterna. Rutorna ligger i ett eget lager efter, så att ingen punkt hamnar ovanpå en öppen ruta. */}
            {tips.map(({ c, label }, i) => (
              <g
                key={c.key}
                id={id(`pt-${i}`)}
                className={`semap-pt semap-${c.kind}`}
                style={{ '--c': COLOR[c.kind], '--d': `${(i * 0.37) % 3}s` } as React.CSSProperties}
                tabIndex={0}
                aria-label={label}
              >
                <circle cx={c.x} cy={c.y} r={c.r * 4.2} fill={`url(#${id(`halo-${c.kind}`)})`} className="semap-halo" />
                <circle cx={c.x} cy={c.y} r={c.r + 1.5} className="semap-pulse" />
                <circle cx={c.x} cy={c.y} r={c.r} className="semap-dot" />
                {c.points.length > 1 && (
                  <text x={c.x} y={c.y + 2.6} textAnchor="middle" className="semap-count">
                    {c.points.length}
                  </text>
                )}
              </g>
            ))}
            <g className="semap-tips" aria-hidden>
              {tips.map(({ c, tip, w, h, tx, ty }, i) => (
                <g
                  key={c.key}
                  id={id(`tip-${i}`)}
                  className="semap-tip"
                  style={{ '--c': COLOR[c.kind] } as React.CSSProperties}
                  transform={`translate(${tx.toFixed(1)} ${ty.toFixed(1)})`}
                >
                  <rect width={w} height={h} rx="7" />
                  <text x="11" y="15" className="semap-tip-head">
                    {tip.head}
                  </text>
                  {tip.names.map((n, j) => (
                    <text key={j} x="11" y={15 + (j + 1) * 13} className="semap-tip-name">
                      {n}
                    </text>
                  ))}
                  {tip.value && (
                    <text x="11" y={15 + (tip.names.length + 1) * 13} className="semap-tip-value">
                      {tip.value}
                    </text>
                  )}
                </g>
              ))}
            </g>
            {/* Visa rätt ruta när dess punkt hovras eller har fokus. Ren CSS, en regel per punkt. */}
            <style>
              {tips
                .map((_, i) => {
                  const pt = `#${id(`pt-${i}`)}`
                  return `${pt}:hover~.semap-tips #${id(`tip-${i}`)},${pt}:focus-visible~.semap-tips #${id(`tip-${i}`)}{opacity:1;visibility:visible}`
                })
                .join('')}
            </style>
          </svg>
        </div>

        <aside className="relative z-10 flex flex-col border-t border-line p-6 lg:border-t-0 lg:border-l">
          <p className="micro">Var de finns</p>
          <h2 className="display mt-2 text-[24px] leading-tight">{summary}</h2>
          <ul className="mt-5 grid gap-2.5 text-[12.5px] text-muted">
            <li className="flex items-center gap-3">
              <i className="semap-key" style={{ '--c': COLOR.customer } as React.CSSProperties} />
              Kunder · {cust.placed} av {cust.all} på kartan
            </li>
            <li className="flex items-center gap-3">
              <i className="semap-key" style={{ '--c': COLOR.prospect } as React.CSSProperties} />
              Liknande bolag · {pros.placed} av {pros.all} på kartan
            </li>
            {areas.length > 0 && (
              <li className="flex items-center gap-3">
                <i className="semap-key semap-key-area" />
                Era säljområden
              </li>
            )}
          </ul>

          {byCity.length > 0 && (
            <>
              <p className="micro mt-7">Per ort</p>
              <ol className="mt-3 grid gap-1.5 text-[13px]">
                {byCity.map((c) => (
                  <li key={c.name} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    {c.customers > 0 && <span className="font-mono text-[11px] text-gold-soft">{plural(c.customers, 'customer')}</span>}
                    {c.prospects > 0 && <span className="font-mono text-[11px] text-[#6ec8e6]">{plural(c.prospects, 'prospect')}</span>}
                  </li>
                ))}
              </ol>
            </>
          )}

          <p className="mt-auto pt-7 text-[12px] leading-relaxed text-faint">
            {missing > 0 && <span className="text-muted">{missing} utan ort. </span>}
            Orten läses ur riktnumret när kunden ringer från ett fast nummer, eller ur ortsnamnet i bolagets namn. Mobilnummer säger
            ingenting om var bolaget finns.
          </p>
        </aside>
      </div>
    </section>
  )
}
