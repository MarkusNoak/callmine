import { shortKr, type Leak, type LeakFlow } from '@/lib/insights/leak'
import { formatMoney } from '@/lib/utils'

const W = 1000
const H = 480
/** Huvudbandets överkant och tjocklek för hela värdet. */
const Y0 = 104
const TMAX = 120
/** Där läckorna landar, och där deras etiketter står. */
const SINK = 372
const NODE_W = 10
const X = [40, 300, 640, 950]
const SLOT_START = 70
const SLOT_GAP = 100
const TIP_W = 270

const f = (n: number) => n.toFixed(1)

/** Bryter en mening i rader för SVG-text, som inte radbryter själv. */
function wrap(text: string, max = 42) {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    if (line && (line + ' ' + word).length > max) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  if (line) lines.push(line)
  return lines
}

interface Placed {
  leak: Leak
  i: number
  /** Överkant och underkant där läckan lämnar noden. */
  a: number
  b: number
  /** Mitten där läckan landar. */
  cx: number
  t: number
  xs: number
}

/**
 * Flödet från samtal till affär som ett sankeydiagram i ren SVG. Bandens
 * tjocklek är kronor. Det som faller bort böjer av nedåt i varmt rött och
 * bärnsten. Orsaken visas vid hover eller fokus med ren CSS, och står även
 * i listan under diagrammet. `uid` gör id:na unika när flera diagram finns
 * i samma dokument.
 */
export function LeakFlowChart({ flow, uid }: { flow: LeakFlow; uid: string }) {
  const id = (s: string) => `${uid}-${s}`
  const top = Math.max(flow.stages[0].value, 1)
  const h = (v: number) => (v > 0 ? Math.max(2, (v / top) * TMAX) : 0)
  const heights = flow.stages.map((s) => h(s.value))
  const leaks = flow.leaks.map((leak, i) => ({ leak, i }))

  // Läckorna staplas under huvudbandet. Den översta landar längst bort så att banden aldrig korsar varandra.
  const placed: Placed[] = []
  for (let s = 0; s < 3; s++) {
    const mine = leaks.filter(({ leak }) => leak.from === flow.stages[s].key)
    const xs = X[s] + NODE_W
    let y = Y0 + heights[s + 1]
    mine.forEach(({ leak, i }, j) => {
      const t = h(leak.value)
      const slot = mine.length - 1 - j
      placed.push({ leak, i, a: y, b: y + t, t, xs, cx: X[s] + NODE_W + SLOT_START + slot * SLOT_GAP })
      y += t
    })
  }

  const band = ({ a, b, cx, t, xs }: Placed) => {
    const r = cx + t / 2
    const l = cx - t / 2
    return [
      `M${f(xs)} ${f(a)}`,
      `C${f(xs + (r - xs) * 0.6)} ${f(a)} ${f(r)} ${f(a + (SINK - a) * 0.4)} ${f(r)} ${SINK}`,
      `L${f(l)} ${SINK}`,
      `C${f(l)} ${f(b + (SINK - b) * 0.4)} ${f(xs + Math.max(0, l - xs) * 0.6)} ${f(b)} ${f(xs)} ${f(b)}`,
      'Z',
    ].join(' ')
  }
  const spine = ({ a, b, cx, xs }: Placed) => {
    const m = (a + b) / 2
    return `M${f(xs)} ${f(m)} C${f(xs + (cx - xs) * 0.6)} ${f(m)} ${f(cx)} ${f(m + (SINK - m) * 0.4)} ${f(cx)} ${SINK}`
  }
  const anchor = (s: number) => (s === 0 ? 'start' : s === 3 ? 'end' : 'middle')
  const labelX = (s: number) => (s === 3 ? X[s] + NODE_W : s === 0 ? X[s] : X[s] + NODE_W / 2)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="lf-svg" role="img" aria-label={`Flödet från samtal till affär. ${flow.leaks.map((l) => l.sentence).join('. ')}.`}>
      <defs>
        <linearGradient id={id('main')} gradientUnits="userSpaceOnUse" x1={X[0]} x2={X[3]} y1="0" y2="0">
          <stop offset="0" className="lf-stop-start" />
          <stop offset=".55" className="lf-stop-mid" />
          <stop offset="1" className="lf-stop-end" />
        </linearGradient>
        {(['lost', 'risk', 'open'] as const).map((k) => (
          <linearGradient key={k} id={id(k)} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={Y0} y2={SINK}>
            <stop offset="0" className={`lf-stop-${k}`} stopOpacity=".75" />
            <stop offset=".6" className={`lf-stop-${k}`} stopOpacity=".35" />
            <stop offset="1" className={`lf-stop-${k}`} stopOpacity=".04" />
          </linearGradient>
        ))}
        <filter id={id('glow')} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>

      {/* Huvudbandet: det som går vidare till nästa steg. */}
      {[0, 1, 2].map((s) => {
        const hh = heights[s + 1]
        if (hh <= 0) return null
        const x1 = X[s] + NODE_W
        const x2 = X[s + 1]
        const lanes = hh > 28 ? [0.3, 0.7] : [0.5]
        return (
          <g key={s}>
            <rect x={x1} y={Y0} width={x2 - x1} height={hh} fill={`url(#${id('main')})`} className="lf-main" />
            <rect x={x1} y={Y0} width={x2 - x1} height={hh} fill={`url(#${id('main')})`} className="lf-main-glow" filter={`url(#${id('glow')})`} />
            {lanes.map((p) => (
              <path key={p} d={`M${x1} ${f(Y0 + hh * p)} L${x2} ${f(Y0 + hh * p)}`} className="lf-flow" />
            ))}
          </g>
        )
      })}

      {/* Samtal utan signal har inget värde, så de syns bara som en hårfin streckad linje. */}
      {flow.leaks
        .filter((l) => l.from === 'calls' && l.count > 0)
        .map((l) => {
          const x1 = X[0] + NODE_W
          const y1 = Y0 + heights[1] + 1
          const cx = X[0] + NODE_W + SLOT_START
          return (
            <g key={l.key} className="lf-silent">
              <path d={`M${x1} ${f(y1)} C${f(x1 + (cx - x1) * 0.6)} ${f(y1)} ${cx} ${f(y1 + (SINK - y1) * 0.4)} ${cx} ${SINK}`} />
              <text x={cx} y={SINK + 22} textAnchor="middle" className="lf-sink-num lf-num-none">
                0 kr
              </text>
              <text x={cx} y={SINK + 38} textAnchor="middle" className="lf-sink-label">
                {l.label}
              </text>
              <text x={cx} y={SINK + 52} textAnchor="middle" className="lf-sink-meta">
                {l.count.toLocaleString('sv-SE')} samtal
              </text>
            </g>
          )
        })}

      {/* Läckorna. */}
      {placed
        .filter((p) => p.t > 0)
        .map((p) => (
          <g
            key={p.leak.key}
            className={`lf-leak lf-${p.leak.kind}`}
            data-i={p.i}
            tabIndex={0}
            aria-label={p.leak.sentence}
          >
            <path d={band(p)} fill={`url(#${id(p.leak.kind)})`} className="lf-band" />
            <path d={spine(p)} className="lf-flow lf-flow-leak" style={{ strokeWidth: Math.min(2, Math.max(1, p.t / 20)) }} />
            <line x1={p.cx - p.t / 2} x2={p.cx + p.t / 2} y1={SINK} y2={SINK} className="lf-sink-edge" />
            <text x={p.cx} y={SINK + 22} textAnchor="middle" className={`lf-sink-num lf-num-${p.leak.kind}`}>
              {shortKr(p.leak.value)}
            </text>
            <text x={p.cx} y={SINK + 38} textAnchor="middle" className="lf-sink-label">
              {p.leak.label}
            </text>
            <text x={p.cx} y={SINK + 52} textAnchor="middle" className="lf-sink-meta">
              {p.leak.count.toLocaleString('sv-SE')} samtal
            </text>
          </g>
        ))}

      {/* Noderna med etiketter ovanför. */}
      {flow.stages.map((s, i) => (
        <g key={s.key} className={`lf-node lf-node-${s.key}`}>
          <rect x={X[i]} y={Y0} width={NODE_W} height={Math.max(2, heights[i])} rx="2" className="lf-node-bar" />
          <text x={labelX(i)} y={Y0 - 58} textAnchor={anchor(i)} className="lf-stage-label">
            {s.label}
          </text>
          <text x={labelX(i)} y={Y0 - 34} textAnchor={anchor(i)} className="lf-stage-num">
            {i === 0 ? s.note : formatMoney(s.value)}
          </text>
          <text x={labelX(i)} y={Y0 - 16} textAnchor={anchor(i)} className="lf-stage-meta">
            {i === 0 ? `${flow.stages[1].count.toLocaleString('sv-SE')} med signal` : s.note}
          </text>
        </g>
      ))}

      {/* Förklaringarna ligger sist så att de hamnar överst, och tänds av hover på sitt band. */}
      {placed
        .filter((p) => p.t > 0)
        .map((p) => {
          const lines = wrap(p.leak.sentence)
          const bh = 34 + lines.length * 16
          const x = Math.min(Math.max(p.cx - TIP_W / 2, 8), W - TIP_W - 8)
          const y = SINK - 18 - bh
          return (
            <g key={p.leak.key} className={`lf-tip lf-${p.leak.kind}`} data-i={p.i} aria-hidden>
              <rect x={x} y={y} width={TIP_W} height={bh} rx="12" className="lf-tip-box" />
              <text x={x + 14} y={y + 22} className="lf-tip-label">
                {p.leak.label} · {formatMoney(p.leak.value)}
              </text>
              <text x={x + 14} y={y + 42} className="lf-tip-text">
                {lines.map((line, k) => (
                  <tspan key={k} x={x + 14} dy={k ? 16 : 0}>
                    {line}
                  </tspan>
                ))}
              </text>
            </g>
          )
        })}
    </svg>
  )
}

/**
 * Mobilversionen av flödet: stegen uppifrån och ned, med det som faller bort
 * mellan stegen. Staplarna har samma skala som diagrammet, så inget behöver
 * rullas i sidled och orsaken står i klartext vid varje läcka.
 */
export function LeakFlowStack({ flow }: { flow: LeakFlow }) {
  const top = Math.max(flow.stages[0].value, 1)
  const pct = (v: number) => `${Math.max(v > 0 ? 2 : 0, Math.min(100, (v / top) * 100))}%`
  return (
    <ol className="lf-stack" aria-label="Flödet från samtal till affär">
      {flow.stages.map((s, i) => {
        const out = flow.leaks.filter((l) => l.from === s.key && (l.value > 0 || l.kind === 'none') && l.count > 0)
        return (
          <li key={s.key} className={`lf-stack-stage lf-node-${s.key}`}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[14px]">{s.label}</p>
              <p className="font-mono text-[13px] tabular-nums">{i === 0 ? s.note : formatMoney(s.value)}</p>
            </div>
            <div className="lf-stack-track" aria-hidden>
              <i className="lf-stack-bar" style={{ width: pct(s.value) }} />
            </div>
            <p className="mt-1 font-mono text-[11px] text-faint">
              {i === 0 ? `${flow.stages[1].count.toLocaleString('sv-SE')} med signal` : s.note}
            </p>
            {i < flow.stages.length - 1 && out.length > 0 && (
              <ul className="lf-stack-leaks">
                {out.map((l) => (
                  <li key={l.key} className={`lf-stack-leak lf-${l.kind}`} data-i={flow.leaks.indexOf(l)}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-[13px]">{l.label}</p>
                      <p className="lf-stack-num font-mono text-[12px] tabular-nums">
                        {l.kind === 'none' ? '0 kr' : `−${shortKr(l.value)}`}
                      </p>
                    </div>
                    {l.kind !== 'none' && (
                      <div className="lf-stack-track lf-stack-track-thin" aria-hidden>
                        <i className="lf-stack-bar" style={{ width: pct(l.value) }} />
                      </div>
                    )}
                    <p className="mt-1 text-[12px] leading-snug text-muted">
                      {l.kind === 'none' ? `${l.count.toLocaleString('sv-SE')} samtal utan köpsignal.` : l.sentence}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Kortet "Var pengarna läcker": rubriktalet, diagrammet och orsakerna i
 * klartext. Med `example` står det tydligt att siffrorna är påhittade.
 */
export function LeakPanel({ flow, uid, example = false }: { flow: LeakFlow; uid: string; example?: boolean }) {
  const shown = flow.leaks.filter((l) => l.kind !== 'none')
  const share = flow.base > 0 ? Math.round((flow.total / flow.base) * 100) : 0

  return (
    <div className="lf">
      <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <p className="micro flex items-center gap-3">
            Var pengarna läcker
            {example && <span className="lf-example">Exempel</span>}
          </p>
          <p className="mt-5 flex items-center gap-2 text-[14px] text-muted">
            <i className="size-1.5 rounded-full bg-churn" aria-hidden />
            Förlorat eller på spel
          </p>
          <p className="num-lg lf-headline mt-2">{formatMoney(flow.total)}</p>
          <p className="mt-2 font-mono text-[12px] text-muted tabular-nums">
            {formatMoney(flow.lost)} förlorat · {formatMoney(flow.atRisk)} på spel
          </p>
        </div>
        {flow.base > 0 && (
          <p className="max-w-[320px] text-[13px] leading-relaxed text-muted lg:text-right">
            Av {formatMoney(flow.base)} som samtalen visade är {share} % förlorat eller orört. Värdet är säljarens egna belopp, eller
            analysens uppskattning där inget satts.
          </p>
        )}
      </div>

      {flow.base > 0 ? (
        <>
          <div className="lf-chart mt-8 max-sm:hidden">
            <LeakFlowChart flow={flow} uid={uid} />
          </div>
          <div className="mt-6 sm:hidden">
            <LeakFlowStack flow={flow} />
          </div>
        </>
      ) : (
        <p className="mt-8 text-sm text-muted">Inga signaler med värde än. Flödet syns när de första samtalen är analyserade.</p>
      )}

      {shown.length > 0 && (
        <ul className="mt-6 grid gap-x-8 gap-y-3 max-sm:hidden sm:grid-cols-2">
          {shown.map((l) => (
            <li key={l.key} className={`lf-item lf-${l.kind}`} data-i={flow.leaks.indexOf(l)}>
              <i className="lf-swatch" aria-hidden />
              <div className="min-w-0">
                <p className="text-[13.5px]">{l.sentence}</p>
                <p className="mt-0.5 font-mono text-[11px] text-faint tabular-nums">
                  {l.label} · {l.count.toLocaleString('sv-SE')} samtal · {formatMoney(l.value)}
                  {l.unvalued > 0 && ` · ${l.unvalued} utan uppskattat värde`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
