import Link from 'next/link'
import { shortDate, shortOutcome, strongestSignal, timeAxis, type Customer } from '@/lib/customers'
import { formatMoney, SIGNAL_COLORS, SIGNAL_LABELS } from '@/lib/utils'

const W = 1000
const H = 240
const PAD = 18
const NONE = '#8b8c96'

export const signalColor = (type: string | undefined) => (type ? (SIGNAL_COLORS[type] ?? NONE) : NONE)

// Etiketten under pricken när den ligger högt, och växelvis när två prickar ligger nära.
function labelSide(points: { x: number; v: number }[], i: number): 'up' | 'down' {
  const p = points[i]
  const prev = points[i - 1]
  if (prev && p.x - prev.x < 9) return labelSide(points, i - 1) === 'up' ? 'down' : 'up'
  return p.v > 70 ? 'down' : 'up'
}

/**
 * Kundens historia som ett instrument: varje samtal är en lysande punkt på
 * en graderad tidsaxel, höjden är chansen till affär. Vunna och förlorade
 * affärer står som egna markörer. Allt är server-renderat; citatet visas vid
 * hover eller fokus med ren CSS.
 */
export function CustomerTimeline({ customer }: { customer: Customer }) {
  const axis = timeAxis([...customer.calls.map((c) => c.created_at), ...customer.events.map((e) => e.at)])
  const span = axis.end - axis.start
  const pct = (t: number) => Math.max(0, Math.min(100, ((t - axis.start) / span) * 100))
  const x = (t: number) => (pct(t) / 100) * W
  const y = (v: number) => PAD + (1 - v / 100) * (H - PAD * 2)

  const points = customer.calls.map((c, i) => {
    const t = new Date(c.created_at).getTime()
    const top = strongestSignal(c.analysis?.signals)
    return { call: c, n: i + 1, t, x: pct(t), v: c.score ?? 0, top, color: signalColor(top?.type) }
  })

  // Mjuk linje mellan samtalen, med kontrollpunkterna på halva avståndet så att den aldrig slår över.
  const first = points[0]
  const last = points[points.length - 1]
  let d = `M${x(first.t)} ${y(first.v)}`
  for (let i = 1; i < points.length; i++) {
    const [a, p] = [points[i - 1], points[i]]
    const mid = (x(a.t) + x(p.t)) / 2
    d += ` C ${mid} ${y(a.v)}, ${mid} ${y(p.v)}, ${x(p.t)} ${y(p.v)}`
  }
  const area = `${d} L${x(last.t)} ${H} L${x(first.t)} ${H} Z`
  const uid = customer.key.replace(/[^a-z0-9]/gi, '')
  // Har det gått en tid sedan senaste samtalet syns tystnaden som en streckad linje fram till idag.
  const silent = axis.now - last.t > 3 * 86_400_000

  return (
    <div className="cust-chart -mx-2 overflow-x-auto px-2 pb-2">
      <div className="grid min-w-[640px] grid-cols-[44px_1fr] gap-x-3 pr-10">
        {/* Händelsebandet: vunna och förlorade affärer, ovanför kurvan. */}
        <span className="self-center font-mono text-[9.5px] tracking-[0.12em] text-white/35 uppercase">Utfall</span>
        <div className="relative h-9">
          {customer.events.map((e) => (
            <Link
              key={`${e.callId}-${e.status}`}
              href={`/calls/${e.callId}`}
              className={`cust-event cust-event-${e.status}`}
              style={{ left: `${pct(new Date(e.at).getTime())}%` }}
              aria-label={`${e.status === 'won' ? 'Affär' : 'Ingen affär'} ${shortDate(e.at)}`}
            >
              <i aria-hidden />
              <span>
                {e.status === 'won' ? 'Affär' : 'Ingen affär'}
                {e.value ? ` · ${formatMoney(e.value)}` : ''}
                <em> {shortDate(e.at)}</em>
              </span>
            </Link>
          ))}
        </div>

        {/* Graderad skala för chansen, som på ett instrument. */}
        <svg viewBox={`0 0 44 ${H}`} preserveAspectRatio="none" className="block h-[240px] w-[44px]" aria-hidden>
          {Array.from({ length: 21 }, (_, i) => i * 5).map((v) => {
            const major = v % 25 === 0
            return (
              <line
                key={v}
                x1={major ? 30 : 36}
                x2="44"
                y1={y(v)}
                y2={y(v)}
                stroke={major ? '#e9d8a6' : '#fff'}
                strokeOpacity={major ? 0.55 : 0.16}
                vectorEffect="non-scaling-stroke"
              />
            )
          })}
          <line x1="44" x2="44" y1={y(100)} y2={y(0)} stroke="#fff" strokeOpacity=".14" vectorEffect="non-scaling-stroke" />
        </svg>

        <div className="relative h-[240px]">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="draw absolute inset-0 block h-full w-full"
            aria-hidden
          >
            <defs>
              <linearGradient id={`cust-line-${uid}`} x1="0" x2="1">
                <stop offset="0" stopColor="#ffffff" stopOpacity=".4" />
                <stop offset="1" stopColor="#e9d8a6" />
              </linearGradient>
              <linearGradient id={`cust-fill-${uid}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#b9b4ff" stopOpacity=".2" />
                <stop offset="1" stopColor="#b9b4ff" stopOpacity="0" />
              </linearGradient>
            </defs>
            {axis.months.map((m) => (
              <line
                key={m.at}
                x1={x(m.at)}
                x2={x(m.at)}
                y1="0"
                y2={H}
                stroke="#fff"
                strokeOpacity=".06"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {[25, 50, 75].map((g) => (
              <line
                key={g}
                x1="0"
                x2={W}
                y1={y(g)}
                y2={y(g)}
                stroke="#fff"
                strokeOpacity=".09"
                strokeDasharray="3 5"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {customer.events.map((e) => (
              <line
                key={`${e.callId}-${e.status}`}
                x1={x(new Date(e.at).getTime())}
                x2={x(new Date(e.at).getTime())}
                y1="0"
                y2={H}
                stroke={e.status === 'won' ? '#34d399' : '#fb7185'}
                strokeOpacity=".45"
                strokeDasharray="2 4"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <line
              x1={x(axis.now)}
              x2={x(axis.now)}
              y1="0"
              y2={H}
              stroke="#e9d8a6"
              strokeOpacity=".35"
              strokeDasharray="1 3"
              vectorEffect="non-scaling-stroke"
            />
            {points.length > 1 && <path d={area} fill={`url(#cust-fill-${uid})`} />}
            {silent && (
              <line
                x1={x(last.t)}
                x2={x(axis.now)}
                y1={y(last.v)}
                y2={y(last.v)}
                stroke="#e9d8a6"
                strokeOpacity=".4"
                strokeDasharray="2 5"
                vectorEffect="non-scaling-stroke"
              />
            )}
            {points.length > 1 && (
              <path
                d={d}
                fill="none"
                stroke={`url(#cust-line-${uid})`}
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                style={{ filter: 'drop-shadow(0 0 6px rgb(233 216 166 / .6))' }}
              />
            )}
          </svg>

          {[0, 25, 50, 75, 100].map((g) => (
            <span
              key={g}
              className="absolute -right-1 translate-x-full -translate-y-1/2 pl-2 font-mono text-[10px] text-white/35"
              style={{ top: `${(y(g) / H) * 100}%` }}
            >
              {g} %
            </span>
          ))}
          {silent && (
            <span
              className="absolute top-1 pl-1.5 font-mono text-[9.5px] tracking-[0.12em] text-[#e9d8a6]/70 uppercase"
              style={{ left: `${pct(axis.now)}%` }}
            >
              Idag
            </span>
          )}

          {points.map((p, i) => {
            const side = labelSide(points, i)
            // Citatrutan ska inte gå utanför kortet: inåt vid kanterna, nedåt från höga punkter.
            const align = p.x < 18 ? 'start' : p.x > 82 ? 'end' : 'center'
            const quote = p.top?.quote
            return (
              <Link
                key={p.call.id}
                href={`/calls/${p.call.id}`}
                className="cust-point rise"
                style={
                  {
                    left: `${p.x}%`,
                    top: `${(y(p.v) / H) * 100}%`,
                    '--c': p.color,
                    '--delay': `${0.3 + i * 0.12}s`,
                  } as React.CSSProperties
                }
                aria-label={`Samtal ${p.n}, ${shortDate(p.call.created_at)}, ${p.v} procent. ${quote ? `”${quote}”` : ''}`}
              >
                <span className="cust-dot moment size-[24px] font-mono text-[10.5px]">{p.n}</span>
                <span className={`cust-label cust-label-${side}`}>
                  <span className="text-white/55">{shortDate(p.call.created_at)}</span>
                  <span className="text-white"> · {p.v} %</span>
                  <span className="block" style={{ color: p.color }}>
                    {shortOutcome(p.call)}
                  </span>
                </span>
                <span className={`cust-tip cust-tip-${p.v >= 50 ? 'down' : 'up'} cust-tip-${align}`} role="tooltip">
                  <span className="flex items-center justify-between gap-3 font-mono text-[10px] tracking-[0.1em] text-white/45 uppercase">
                    <span>
                      {shortDate(p.call.created_at)}
                      {p.call.seller_name && ` · ${p.call.seller_name}`}
                    </span>
                    {p.top && <span style={{ color: p.color }}>{SIGNAL_LABELS[p.top.type] ?? p.top.type}</span>}
                  </span>
                  <span className="mt-2 block text-[13.5px] leading-snug text-white">
                    {quote ? `”${quote}”` : (p.call.analysis?.summary ?? 'Inga signaler i samtalet.')}
                  </span>
                  <span className="mt-2 block text-[11.5px] text-white/50">Öppna samtalet →</span>
                </span>
              </Link>
            )
          })}
        </div>

        {/* Tidsaxeln: månader som huvudstreck, måndagar som mellanstreck, dagar som fin gradering. */}
        <span />
        <div className="relative mt-1 h-9">
          <svg
            viewBox={`0 0 ${W} 12`}
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 block h-3 w-full"
            aria-hidden
          >
            <line x1="0" x2={W} y1="0.5" y2="0.5" stroke="#fff" strokeOpacity=".16" vectorEffect="non-scaling-stroke" />
            {axis.days.map((t) => (
              <line
                key={t}
                x1={x(t)}
                x2={x(t)}
                y1="0"
                y2="3"
                stroke="#fff"
                strokeOpacity=".1"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {axis.weeks.map((t) => (
              <line
                key={t}
                x1={x(t)}
                x2={x(t)}
                y1="0"
                y2="6"
                stroke="#fff"
                strokeOpacity=".22"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {axis.months.map((m) => (
              <line
                key={m.at}
                x1={x(m.at)}
                x2={x(m.at)}
                y1="0"
                y2="12"
                stroke="#e9d8a6"
                strokeOpacity=".6"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {points.map((p) => (
              <line
                key={p.call.id}
                x1={x(p.t)}
                x2={x(p.t)}
                y1="0"
                y2="8"
                stroke={p.color}
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {axis.months.map((m) => (
            <span
              key={m.at}
              className="absolute top-4 pl-1.5 font-mono text-[10.5px] tracking-[0.08em] text-white/50 uppercase"
              style={{ left: `${pct(m.at)}%` }}
            >
              {m.label}
              {m.year && <span className="text-white/25"> {m.year}</span>}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
