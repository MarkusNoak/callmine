import Link from 'next/link'
import { agentById } from '@/lib/agents/registry'
import { formatClock } from '@/lib/utils'
import type { AgentRun } from '@/types'
import { Icon } from '../ui/icons'
import { Pill } from '../ui/tag'

const STATUS = {
  done: <Pill tone="ok">Klart</Pill>,
  needs_approval: <Pill tone="wait">Godkänn</Pill>,
  failed: <Pill tone="bad">Fel</Pill>,
  skipped: <Pill tone="muted">Hoppade över</Pill>,
}

export function ActivityFeed({ runs, empty }: { runs: AgentRun[]; empty: string }) {
  if (runs.length === 0) return <p className="py-4 text-sm text-muted">{empty}</p>
  return (
    <ol>
      {runs.map((run) => {
        const agent = agentById(run.agent)
        return (
          <li key={run.id} className="grid grid-cols-[28px_1fr_auto] items-start gap-3 border-t border-line py-3 first:border-t-0">
            <span className="mt-0.5 flex size-7 items-center justify-center rounded-lg bg-[#f1f2f8] text-accent-ink">
              <Icon name={run.agent} className="size-[15px]" />
            </span>
            <div className="min-w-0 text-[13px]">
              <div className="flex items-baseline gap-2">
                <span className="font-medium">{agent?.name ?? run.agent}</span>
                <span className="font-mono text-[11px] text-faint">{formatClock(run.created_at)}</span>
              </div>
              <p className="mt-0.5 leading-snug text-muted">
                {run.call_id ? (
                  <Link href={`/calls/${run.call_id}`} className="hover:text-ink">
                    {run.summary}
                  </Link>
                ) : (
                  run.summary
                )}
              </p>
            </div>
            {STATUS[run.status]}
          </li>
        )
      })}
    </ol>
  )
}
