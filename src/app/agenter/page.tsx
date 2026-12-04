import { connection } from 'next/server'
import { ActivityFeed } from '@/components/agents/activity-feed'
import { AgentToggle } from '@/components/agents/agent-toggle'
import { Icon } from '@/components/ui/icons'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { AGENTS } from '@/lib/agents/registry'
import { getAgentStates, isDemo, isReady, listAgentRuns } from '@/lib/data'

export default async function Agents() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const [states, runs] = await Promise.all([getAgentStates(), listAgentRuns({ limit: 25 })])

  return (
    <div>
      <PageHead
        eyebrow="Agenter"
        title="Nästa steg tas innan säljaren hunnit lägga på"
        lede="Agenterna tar nästa steg efter varje samtal. Inget skickas till en kund utan att säljaren godkänt det."
      />
      <div className="grid gap-6 lg:grid-cols-[7fr_5fr]">
        <div className="grid content-start gap-4 sm:grid-cols-2">
          {AGENTS.map((agent) => (
            <article key={agent.id} className={`card flex flex-col gap-3 p-6 transition-opacity ${states[agent.id] ? '' : 'opacity-70'}`}>
              <div className="flex items-center justify-between gap-3">
                <span className={`flex size-9 items-center justify-center rounded-full ${states[agent.id] ? 'bg-ink text-white' : 'bg-chip text-ink'}`}>
                  <Icon name={agent.id} className="size-[17px]" />
                </span>
                <AgentToggle id={agent.id} enabled={states[agent.id]} soon={!agent.ready} locked={isDemo()} />
              </div>
              <h2 className="mt-2 text-[18px] tracking-[-0.02em]">{agent.name}</h2>
              <p className="text-[13px] leading-relaxed text-muted">{agent.description}</p>
              <div className="mt-auto flex justify-between gap-3 border-t border-line pt-3 text-xs text-faint">
                <span>{agent.trigger}</span>
                <span>{agent.needs === 'Ingen' ? 'Ingen koppling krävs' : `Kräver ${agent.needs}`}</span>
              </div>
            </article>
          ))}
        </div>
        <aside className="card self-start px-6 pt-5 pb-2">
          <h2 className="micro pb-1">Aktivitet</h2>
          <ActivityFeed runs={runs} empty="Agenterna har inte gjort något än." />
        </aside>
      </div>
    </div>
  )
}
