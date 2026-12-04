import { Icon } from '@/components/ui/icons'
import type { AgentDefinition } from '@/lib/agents/registry'
import { formatClock } from '@/lib/utils'
import type { AgentRun } from '@/types'
import { AgentToggle } from './agent-toggle'

/** Varje agent har en egen färg, så att den känns igen i flödet och loggen. */
export const AGENT_ACCENT: Record<string, string> = {
  crm: '#6ec8e6',
  followup: '#b9b4ff',
  quote: '#e9d8a6',
  booking: '#a3e635',
  slack: '#f472b6',
  churn: '#fb7185',
  nudge: '#fbbf24',
  briefing: '#7dd3fc',
  coach: '#34d399',
  mail: '#60a5fa',
}

const OUTPUT: Record<string, string> = {
  crm: 'Affär i CRM',
  followup: 'Mejlutkast',
  quote: 'Offert att signera',
  booking: 'Mötesförslag',
  slack: 'Ping till säljaren',
  churn: 'Larm till chefen',
  nudge: 'Påminnelse',
  briefing: 'Brief i Slack',
  coach: 'Tips till säljaren',
  mail: 'Leads ur inkorgen',
}

export function AgentCard({
  agent,
  on,
  runs,
  locked,
}: {
  agent: AgentDefinition
  on: boolean
  runs: AgentRun[]
  locked: boolean
}) {
  const accent = AGENT_ACCENT[agent.id] ?? '#e9d8a6'
  const last = runs[0]
  const approvals = runs.filter((r) => r.status === 'needs_approval').length
  return (
    <article
      className={`card group relative flex flex-col overflow-hidden p-0 transition-transform duration-300 hover:-translate-y-1 ${on ? 'card-glow' : ''}`}
      style={{ '--accent': accent } as React.CSSProperties}
    >
      {/* Agentens färg som ett norrsken i hörnet. */}
      <span
        className={`pointer-events-none absolute -top-24 -right-16 size-64 rounded-full blur-3xl transition-opacity duration-500 ${on ? 'opacity-30 group-hover:opacity-50' : 'opacity-0'}`}
        style={{ background: accent }}
        aria-hidden
      />
      <div className="relative flex items-start gap-4 p-6 pb-4">
        <span
          className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl"
          style={
            on
              ? {
                  background: `linear-gradient(140deg, ${accent}, color-mix(in srgb, ${accent} 45%, #0b0c10))`,
                  boxShadow: `0 10px 30px -8px ${accent}, inset 0 1px 0 rgb(255 255 255/.35)`,
                  color: '#06070a',
                }
              : { background: 'rgb(255 255 255 / .05)', boxShadow: 'var(--shadow-chip)', color: 'var(--color-muted)' }
          }
        >
          <Icon name={agent.id} className="size-[20px]" />
          {on && <span className="ping-ring absolute inset-0 rounded-2xl border" style={{ borderColor: accent }} />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={`text-[17px] tracking-[-0.02em] ${on ? 'text-ink' : 'text-muted'}`}>{agent.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.06em] text-faint uppercase">
            <i
              className={`size-1.5 rounded-full ${on ? 'animate-pulse' : ''}`}
              style={{ background: on ? accent : 'var(--color-faint)', boxShadow: on ? `0 0 8px ${accent}` : undefined }}
            />
            {!agent.ready ? 'Kommer snart' : on ? (last ? `Körde ${formatClock(last.created_at)}` : 'Lyssnar') : 'Pausad'}
          </p>
        </div>
        <AgentToggle id={agent.id} enabled={on} soon={!agent.ready} locked={locked} bare />
      </div>

      <p className="relative px-6 text-[13px] leading-relaxed text-muted">{agent.description}</p>

      {/* Från utlösare till resultat. */}
      <div className="relative mt-5 flex items-center gap-2 px-6 font-mono text-[10.5px]">
        <span className="truncate rounded-full bg-white/[0.06] px-2.5 py-1 whitespace-nowrap text-muted">{agent.trigger}</span>
        <span className="run-line relative block h-px min-w-4 flex-1 overflow-hidden" style={{ background: `linear-gradient(90deg, rgb(255 255 255/.1), ${on ? accent : 'rgb(255 255 255/.1)'})` }} />
        <span className="shrink-0 rounded-full px-2.5 py-1 whitespace-nowrap" style={on ? { color: accent, background: `color-mix(in srgb, ${accent} 12%, transparent)` } : { color: 'var(--color-faint)', background: 'rgb(255 255 255/.04)' }}>
          {OUTPUT[agent.id] ?? 'Resultat'}
        </span>
      </div>

      <div className="relative mt-5 grid grid-cols-3 border-t border-line">
        <div className="px-6 py-3.5">
          <p className="font-mono text-[9.5px] tracking-[0.12em] text-faint uppercase">Körningar</p>
          <p className="mt-1 text-[18px] tabular-nums">{runs.length}</p>
        </div>
        <div className="border-l border-line px-4 py-3.5">
          <p className="font-mono text-[9.5px] tracking-[0.12em] text-faint uppercase">Väntar på dig</p>
          <p className={`mt-1 text-[18px] tabular-nums ${approvals ? 'text-wait' : ''}`}>{approvals}</p>
        </div>
        <div className="border-l border-line px-4 py-3.5">
          <p className="font-mono text-[9.5px] tracking-[0.12em] text-faint uppercase">Kräver</p>
          <p className="mt-1.5 truncate text-[12.5px] text-muted">{agent.needs === 'Ingen' ? 'Inget' : agent.needs}</p>
        </div>
      </div>
      {last && (
        <p className="relative truncate border-t border-line bg-white/[0.02] px-6 py-2.5 text-[12px] text-muted" title={last.summary}>
          <span style={{ color: accent }}>↳ </span>
          {last.summary}
        </p>
      )}
    </article>
  )
}
