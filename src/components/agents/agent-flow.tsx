import { Icon } from '@/components/ui/icons'
import { Mark } from '@/components/ui/mark'
import type { AgentDefinition } from '@/lib/agents/registry'
import { AGENT_ACCENT } from './agent-card'

const DEST: Record<string, string> = {
  crm: 'CRM',
  quote: 'Signering',
  churn: 'Chefen',
  nudge: 'Säljaren',
  briefing: 'Teamet',
  followup: 'Utkorgen',
  slack: 'Slack',
  coach: 'Säljaren',
  mail: 'Inkorgen',
  booking: 'Kalendern',
}

const W = 1000
const H = 560

/**
 * Hur ett samtal rör sig genom agenterna: in från telefonin, genom analysen
 * och ut till varje agent som är på. Avstängda agenter är streckade.
 * Läget följer reglagen på agentkorten direkt, via CSS, utan att sidan laddas om.
 */
export function AgentFlow({ agents, states }: { agents: AgentDefinition[]; states: Record<string, boolean> }) {
  const src = { x: 70, y: H / 2 }
  const ai = { x: 300, y: H / 2 }
  const ax = 610
  const dx = 900
  const ys = agents.map((_, i) => 28 + (i * (H - 56)) / Math.max(1, agents.length - 1))
  const curve = (x1: number, y1: number, x2: number, y2: number) => {
    const m = (x1 + x2) / 2
    return `M${x1} ${y1} C ${m} ${y1}, ${m} ${y2}, ${x2} ${y2}`
  }
  const pos = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` })

  return (
    <section className="stage relative hidden h-[620px] px-6 py-5 lg:block" aria-label="Agenternas flöde">
      <style>
        {agents
          .map(
            (a) =>
              `body:has([data-agent="${a.id}"] [role="switch"][aria-checked="true"]) [data-flow="${a.id}"]{--on:1}` +
              `body:has([data-agent="${a.id}"] [role="switch"][aria-checked="false"]) [data-flow="${a.id}"]{--on:0}`,
          )
          .join('')}
      </style>
      <div className="flex justify-between font-mono text-[10.5px] tracking-[0.12em] text-white/45 uppercase">
        <span>Samtal in</span>
        <span>Analys</span>
        <span>Agenter</span>
        <span>Ut till</span>
      </div>
      <div className="absolute inset-x-6 top-12 bottom-5">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
          <path d={`M${src.x + 40} ${src.y} L${ai.x - 60} ${ai.y}`} stroke="#fff" strokeOpacity=".25" strokeWidth="1.5" fill="none" />
          <path d={`M${src.x + 40} ${src.y} L${ai.x - 60} ${ai.y}`} stroke="#e9d8a6" strokeWidth="2.5" fill="none" pathLength={1} className="comet" />
          {agents.map((a, i) => {
            const on = states[a.id]
            const d1 = curve(ai.x + 60, ai.y, ax - 100, ys[i])
            const d2 = `M${ax + 100} ${ys[i]} L${dx - 60} ${ys[i]}`
            return (
              <g key={a.id} data-flow={a.id} className="flow" data-on={on || undefined}>
                <path d={d1} fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth="1.5" strokeDasharray="4 6" className="flow-off" />
                <path d={d2} fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth="1.5" strokeDasharray="4 6" className="flow-off" />
                <path d={d1} fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="1.5" className="flow-on" />
                <path d={d2} fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="1.5" className="flow-on" />
                <path d={d1} fill="none" stroke="#e9d8a6" strokeWidth="2.5" pathLength={1} className="comet flow-on" style={{ '--delay': `${0.9 + i * 0.35}s` } as React.CSSProperties} />
                <path d={d2} fill="none" stroke={AGENT_ACCENT[a.id]} strokeWidth="2.5" pathLength={1} className="comet flow-on" style={{ '--delay': `${1.9 + i * 0.35}s` } as React.CSSProperties} />
              </g>
            )
          })}
        </svg>

        <div className="absolute -translate-1/2" style={pos(src.x, src.y)}>
          <div className="glass flex flex-col items-center gap-1.5 rounded-2xl px-4 py-3">
            <span className="wave flex h-6 items-center gap-[3px]">
              {Array.from({ length: 7 }, (_, i) => (
                <i key={i} style={{ '--i': i } as React.CSSProperties} />
              ))}
            </span>
            <span className="text-[11.5px] text-white/70">Telefoni</span>
          </div>
        </div>

        <div className="absolute -translate-1/2" style={pos(ai.x, ai.y)}>
          <div className="relative flex size-[110px] items-center justify-center">
            <span className="spin-slow absolute inset-0 rounded-full border border-dashed border-white/20" />
            <span className="ping-ring absolute inset-3 rounded-full border border-gold/50" />
            <span className="absolute inset-5 rounded-full bg-[radial-gradient(circle,rgb(233_216_166/.35),transparent_70%)] blur-md" />
            <div className="glass-lit relative flex size-14 items-center justify-center rounded-2xl">
              <Mark className="size-7" />
            </div>
          </div>
          <p className="mt-1 text-center text-[11.5px] text-white/70">AI-analys</p>
        </div>

        {agents.map((a, i) => (
          <div
            key={a.id}
            data-flow={a.id}
            className="flow absolute -translate-1/2"
            data-on={states[a.id] || undefined}
            style={{ ...pos(ax, ys[i]), '--accent': AGENT_ACCENT[a.id] } as React.CSSProperties}
          >
            <div className="flow-node glass relative flex w-[200px] items-center gap-2.5 rounded-2xl px-2.5 py-1.5">
              <span className="flow-icon relative flex size-7 items-center justify-center rounded-lg">
                <Icon name={a.id} className="relative size-[14px]" />
              </span>
              <span className="flex-1 truncate text-[12.5px] text-white">{a.name}</span>
              <span className="flow-dot size-1.5 rounded-full" />
            </div>
          </div>
        ))}

        {agents.map((a, i) => (
          <div
            key={a.id}
            data-flow={a.id}
            className="flow absolute -translate-1/2"
            data-on={states[a.id] || undefined}
            style={pos(dx, ys[i])}
          >
            <span className="flow-dest rounded-full px-3 py-1 font-mono text-[10.5px]">
              {DEST[a.id] ?? a.needs}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
