import Link from 'next/link'
import { connection } from 'next/server'
import { ActivityFeed } from '@/components/agents/activity-feed'
import { AutoRefresh } from '@/components/auto-refresh'
import { LatestCall } from '@/components/calls/latest-call'
import { LeadTable } from '@/components/calls/lead-table'
import { Kpi } from '@/components/ui/kpi'
import { NotConfigured } from '@/components/ui/page-head'
import { isOpen, isReady, listAgentRuns, listCalls, revenueSummary } from '@/lib/data'
import { formatClock, formatMoney } from '@/lib/utils'

export default async function Overview() {
  // Översikten ska alltid läsas vid anropet, aldrig förrenderas vid bygget.
  await connection()
  if (!isReady()) return <NotConfigured />

  const [calls, runs] = await Promise.all([listCalls(), listAgentRuns({ limit: 6 })])
  const sum = revenueSummary(calls)
  const processing = calls.filter((c) => c.status === 'uploaded' || c.status === 'transcribing' || c.status === 'analyzing')
  const latest = calls.find((c) => c.status === 'done' && c.analysis)
  const open = calls
    .filter((c) => isOpen(c) && c.lead_status === 'new')
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))

  return (
    <div className="space-y-3.5">
      <AutoRefresh active={processing.length > 0} />
      <h1 className="sr-only">Översikt</h1>

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Kpi
          label="Hittat idag"
          value={formatMoney(sum.foundToday)}
          note={
            sum.latest ? (
              <>
                <em className="font-medium text-ok not-italic">+{formatMoney(sum.latest.value)}</em> kl{' '}
                {formatClock(sum.latest.at)}
              </>
            ) : (
              'Inga leads idag än'
            )
          }
        />
        <Kpi label="Viktad pipeline" value={formatMoney(sum.weighted)} note={`${sum.openCount} öppna affärer`} />
        <Kpi label="Att ringa" value={String(sum.toCall)} note="Bäst först" />
        <Kpi
          label="Vunnet denna månad"
          value={formatMoney(sum.wonMonth)}
          note={sum.atRisk > 0 ? `${formatMoney(sum.atRisk)} i riskzon` : `${sum.wonCount} affärer`}
        />
      </div>

      <div className="grid gap-3.5 lg:grid-cols-[5fr_7fr]">
        <LatestCall processing={processing} latest={latest} />
        <section className="card overflow-hidden">
          <div className="flex items-baseline justify-between px-5 pt-4 pb-3">
            <h2 className="text-[15px] font-medium">Ringlista</h2>
            <Link href="/ringlista" className="text-xs text-muted hover:text-ink">
              Visa alla
            </Link>
          </div>
          {open.length ? (
            <LeadTable calls={open.slice(0, 5)} />
          ) : (
            <p className="border-t border-line px-5 py-6 text-sm text-muted">
              Inga öppna leads. Nya samtal med missade affärer hamnar här, med det mest lovande överst.
            </p>
          )}
        </section>
      </div>

      <section className="card px-5 pt-4 pb-2">
        <div className="flex items-baseline justify-between pb-1">
          <h2 className="text-[15px] font-medium">Agenternas senaste steg</h2>
          <Link href="/agenter" className="text-xs text-muted hover:text-ink">
            Alla agenter
          </Link>
        </div>
        <ActivityFeed runs={runs} empty="Agenterna har inte gjort något än." />
      </section>
    </div>
  )
}
