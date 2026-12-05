import type { RadarAxis } from '@/lib/insights/radar'

const RINGS = [25, 50, 75, 100]

const SIZES = {
  sm: { w: 132, h: 132, r: 52, label: 0 },
  lg: { w: 460, h: 380, r: 128, label: 26 },
}

function geometry(n: number, size: 'sm' | 'lg') {
  const s = SIZES[size]
  const cx = s.w / 2
  const cy = s.h / 2 + (size === 'lg' ? 4 : 0)
  const angle = (i: number) => (i / n) * Math.PI * 2 - Math.PI / 2
  const point = (i: number, v: number) => {
    const a = angle(i)
    const r = (Math.max(0, Math.min(100, v)) / 100) * s.r
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const
  }
  const path = (vals: (number | null)[]) =>
    vals.map((v, i) => point(i, v ?? 0).map((x) => x.toFixed(1)).join(',')).join(' ')
  return { ...s, cx, cy, angle, point, path }
}

/**
 * Säljarens radar: ett polygon per säljare, med teamets snitt som en svag
 * skugga bakom. Ren SVG, server-renderad. `uid` gör gradientens id unikt när
 * flera radarer står på samma sida.
 */
export function SellerRadar({
  axes,
  team,
  uid,
  size = 'sm',
  name,
}: {
  axes: RadarAxis[]
  team?: RadarAxis[]
  uid: string
  size?: 'sm' | 'lg'
  name: string
}) {
  const id = `sr-${uid.replace(/[^a-z0-9_-]/gi, '')}`
  const g = geometry(axes.length, size)
  const lg = size === 'lg'
  const label = axes.map((a) => `${a.label} ${a.value ?? 'saknas'}`).join(', ')

  return (
    <svg
      viewBox={`0 0 ${g.w} ${g.h}`}
      className={`seller-radar seller-radar-${size}`}
      role="img"
      aria-label={`Radar för ${name}: ${label}${team ? '. Teamets snitt i bakgrunden.' : ''}`}
    >
      <defs>
        <radialGradient id={`${id}-fill`} cx="50%" cy="50%" r="60%">
          <stop offset="0" style={{ stopColor: 'rgb(var(--fg-rgb))' }} stopOpacity=".04" />
          <stop offset="1" style={{ stopColor: 'rgb(var(--fg-rgb))' }} stopOpacity=".16" />
        </radialGradient>
      </defs>

      {RINGS.map((v) => (
        <polygon key={v} points={g.path(axes.map(() => v))} className={v === 100 ? 'sr-ring sr-ring-outer' : 'sr-ring'} />
      ))}
      {axes.map((a, i) => {
        const [x, y] = g.point(i, 100)
        return <line key={a.key} x1={g.cx} y1={g.cy} x2={x} y2={y} className="sr-spoke" />
      })}
      {lg &&
        [50, 100].map((v) => {
          const [, y] = g.point(0, v)
          return (
            <text key={v} x={g.cx + 5} y={y + 10} className="sr-tick">
              {v}
            </text>
          )
        })}

      {team && <polygon points={g.path(team.map((a) => a.value))} className="sr-team" />}
      <polygon points={g.path(axes.map((a) => a.value))} fill={`url(#${id}-fill)`} className="sr-shape" />

      {axes.map((a, i) => {
        const [x, y] = g.point(i, a.value ?? 0)
        const t = team?.[i]
        return (
          <g key={a.key} className={`sr-axis ${a.value == null ? 'sr-none' : ''}`}>
            <title>
              {`${a.label}: ${a.value ?? 'saknas'}${a.value != null ? ' av 100' : ''} (${a.display})${t?.value != null ? `. Teamet: ${t.value}` : ''}`}
            </title>
            {/* Större osynlig träffyta, så att hover fungerar på små radarer. */}
            <circle cx={x} cy={y} r={lg ? 12 : 7} className="sr-hit" />
            <circle cx={x} cy={y} r={lg ? 4 : 2.4} className="sr-dot" />
          </g>
        )
      })}

      {lg &&
        axes.map((a, i) => {
          const ang = g.angle(i)
          const cos = Math.cos(ang)
          const sin = Math.sin(ang)
          const [x, y] = [g.cx + cos * (g.r + g.label), g.cy + sin * (g.r + g.label)]
          const anchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end'
          // Etiketten ovanför spetsen när axeln pekar uppåt, annars nedanför.
          const dy = sin < -0.5 ? -14 : sin > 0.5 ? 6 : -4
          const t = team?.[i]
          return (
            <g key={a.key} className="sr-label">
              <text x={x} y={y + dy} textAnchor={anchor} className="sr-name">
                {a.label}
              </text>
              <text x={x} y={y + dy + 16} textAnchor={anchor} className="sr-value">
                {a.value ?? '–'}
                {t?.value != null && (
                  <tspan dx="8" className="sr-team-value">
                    team {t.value}
                  </tspan>
                )}
              </text>
            </g>
          )
        })}
    </svg>
  )
}

/** Förklaringen bredvid den stora radarn: värde, råmått och vad "bra" betyder. */
export function RadarLegend({ axes, team }: { axes: RadarAxis[]; team?: RadarAxis[] }) {
  return (
    <ul className="sr-legend">
      {axes.map((a, i) => {
        const t = team?.[i]
        return (
          <li key={a.key}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[14px]">{a.label}</span>
              <span className="font-mono text-[12px] tabular-nums">
                <span className={a.value == null ? 'text-faint' : 'text-ink'}>{a.value ?? '–'}</span>
                {t?.value != null && <span className="text-faint"> / team {t.value}</span>}
              </span>
            </div>
            <span className="sr-bar" aria-hidden>
              {t?.value != null && <i className="sr-bar-team" style={{ left: `${t.value}%` }} />}
              <i className="sr-bar-me" style={{ width: `${a.value ?? 0}%` }} />
            </span>
            <p className="chart-axis">
              {a.value == null ? 'för lite underlag' : `${a.display} · ${a.n} samtal`}
            </p>
            <p className="text-[12.5px] leading-relaxed text-muted">
              <span className="text-ink">Bra: </span>
              {a.good}
            </p>
          </li>
        )
      })}
    </ul>
  )
}
