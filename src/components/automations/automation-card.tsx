import { AgentToggle } from '@/components/agents/agent-toggle'
import { ACTION_LABELS, TRIGGER_LABELS, type Automation } from '@/lib/automations/types'
import { formatMoney, SIGNAL_LABELS } from '@/lib/utils'
import { GAP_ACCENT } from './gap-list'

/** En automation som en mening i tre steg: När, Om, Gör. Tänds när den är på. */
export function AutomationCard({ auto, runs, locked }: { auto: Automation; runs: number; locked: boolean }) {
  const accent = GAP_ACCENT[auto.trigger.kind] ?? '#e9d8a6'
  const when = [
    auto.trigger.signal ? (SIGNAL_LABELS[auto.trigger.signal] ?? TRIGGER_LABELS[auto.trigger.kind]) : TRIGGER_LABELS[auto.trigger.kind],
    auto.trigger.hours ? `efter ${auto.trigger.hours} h` : null,
  ]
    .filter(Boolean)
    .join(' ')
  const ifs = [
    auto.conditions.minValue != null && `värde över ${formatMoney(auto.conditions.minValue)}`,
    auto.conditions.minScore != null && `chans över ${auto.conditions.minScore} %`,
  ].filter(Boolean) as string[]
  const steps = [
    { k: 'När', v: [when] },
    { k: 'Om', v: ifs.length ? ifs : ['Alltid'] },
    { k: 'Gör', v: auto.actions.map((a) => ACTION_LABELS[a.kind]) },
  ]
  return (
    <article className="card card-glow agent-card relative overflow-hidden p-0" style={{ '--accent': accent } as React.CSSProperties}>
      <span className="agent-aura pointer-events-none absolute -top-24 -right-20 size-64 rounded-full blur-3xl" aria-hidden />
      <div className="relative flex items-start justify-between gap-4 px-6 pt-5">
        <div>
          <p className="flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.08em] text-faint uppercase">
            <i className="agent-dot size-1.5 rounded-full" />
            <span className="agent-on-only">Aktiv · körd {runs} gånger</span>
            <span className="agent-off-only">Pausad</span>
          </p>
          <h3 className="agent-title mt-2 text-[16.5px] leading-snug tracking-[-0.015em]">{auto.name}</h3>
        </div>
        <AgentToggle id={auto.id} enabled={auto.enabled} locked={locked} bare endpoint={`/api/automations/${auto.id}`} />
      </div>
      <ol className="relative mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 px-6 pb-6">
        {steps.map((s, i) => (
          <li key={s.k} className="contents">
            <span className="relative flex flex-col items-center">
              <span className="agent-out flex h-6 w-11 items-center justify-center rounded-full font-mono text-[10px] tracking-[0.1em] uppercase">{s.k}</span>
              {i < 2 && <span className="agent-line run-line relative mt-1 block w-px flex-1 overflow-hidden" />}
            </span>
            <span className="flex flex-wrap gap-1.5 pb-1">
              {s.v.map((v) => (
                <span key={v} className="rounded-lg bg-white/[0.05] px-2.5 py-1 text-[12.5px] text-ink/85 shadow-[var(--shadow-chip)]">
                  {v}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ol>
    </article>
  )
}
