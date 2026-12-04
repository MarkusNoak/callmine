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
      className="card card-glow agent-card group relative flex flex-col overflow-hidden p-0 transition-transform duration-300 hover:-translate-y-1"
      style={{ '--accent': accent } as React.CSSProperties}
      data-agent={agent.id}
    >
      {/* Utseendet styrs av reglagets läge i CSS, så att kortet tänds direkt när agenten slås på. */}
      <span className="agent-aura pointer-events-none absolute -top-24 -right-16 size-64 rounded-full blur-3xl" aria-hidden />
      <div className="relative flex items-start gap-4 p-6 pb-4">
        <span className="agent-icon relative flex size-12 shrink-0 items-center justify-center rounded-2xl">
          <Icon name={agent.id} className="size-[20px]" />
          <span className="agent-ping ping-ring absolute inset-0 rounded-2xl border" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="agent-title text-[17px] tracking-[-0.02em]">{agent.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.06em] text-faint uppercase">
            <i className="agent-dot size-1.5 rounded-full" />
            {!agent.ready ? (
              'Kommer snart'
            ) : (
              <>
                <span className="agent-on-only">{last ? `Körde ${formatClock(last.created_at)}` : 'Aktiv · lyssnar'}</span>
                <span className="agent-off-only">Pausad</span>
              </>
            )}
          </p>
        </div>
        <AgentToggle id={agent.id} enabled={on} soon={!agent.ready} locked={locked} bare />
      </div>

      <p className="relative px-6 text-[13px] leading-relaxed text-muted">{agent.description}</p>

      {/* Från utlösare till resultat. */}
      <div className="relative mt-5 flex items-center gap-2 px-6 font-mono text-[10.5px]">
        <span className="truncate rounded-full bg-white/[0.06] px-2.5 py-1 whitespace-nowrap text-muted">{agent.trigger}</span>
        <span className="agent-line run-line relative block h-px min-w-4 flex-1 overflow-hidden" />
        <span className="agent-out shrink-0 rounded-full px-2.5 py-1 whitespace-nowrap">{OUTPUT[agent.id] ?? 'Resultat'}</span>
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
