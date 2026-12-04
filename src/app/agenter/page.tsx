import { connection } from 'next/server'
import { ActivityFeed } from '@/components/agents/activity-feed'
import { AgentFlow } from '@/components/agents/agent-flow'
import { AgentCard } from '@/components/agents/agent-card'
import type { AgentId } from '@/types'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { AGENTS } from '@/lib/agents/registry'
import { getAgentStates, isDemo, isReady, listAgentRuns } from '@/lib/data'

const GROUPS: { eyebrow: string; title: string; lede: string; ids: AgentId[] }[] = [
  {
    eyebrow: 'Driver affär',
    title: 'Från samtal till signerad offert',
    lede: 'Allt som behövs för att stänga: CRM, uppföljning, offert, möte och en ping till säljaren.',
    ids: ['crm', 'followup', 'quote', 'booking', 'slack', 'mail'],
  },
  {
    eyebrow: 'Skyddar intäkt',
    title: 'Inget lead blir liggande',
    lede: 'Larmar när en kund kan lämna och påminner om leads som ingen har ringt.',
    ids: ['churn', 'nudge'],
  },
  {
    eyebrow: 'Gör teamet bättre',
    title: 'Varje morgon, varje samtal',
    lede: 'En brief som sätter dagen och tips som gör nästa samtal bättre.',
    ids: ['briefing', 'coach'],
  },
]

export default async function Agents() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const [states, runs] = await Promise.all([getAgentStates(), listAgentRuns({ limit: 200 })])

  return (
    <div>
      <PageHead
        eyebrow="Agenter"
        title="Nästa steg tas innan säljaren hunnit lägga på"
        lede="Agenterna tar nästa steg efter varje samtal. Inget skickas till en kund utan att säljaren godkänt det."
      />
      <AgentFlow agents={AGENTS} states={states} />
      {GROUPS.map((g) => (
        <section key={g.title} className="mt-12">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="micro">{g.eyebrow}</p>
              <h2 className="display mt-2 text-[28px]">{g.title}</h2>
            </div>
            <p className="hidden max-w-[360px] text-right text-[13px] text-muted sm:block">{g.lede}</p>
          </div>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {g.ids.map((id) => {
              const agent = AGENTS.find((a) => a.id === id)!
              return (
                <AgentCard key={id} agent={agent} on={states[id]} runs={runs.filter((r) => r.agent === id)} locked={isDemo()} />
              )
            })}
          </div>
        </section>
      ))}

      <section className="card mt-12 px-6 pt-5 pb-2">
        <h2 className="micro pb-1">Senaste aktivitet</h2>
        <ActivityFeed runs={runs.slice(0, 8)} empty="Agenterna har inte gjort något än." />
      </section>
    </div>
  )
}
