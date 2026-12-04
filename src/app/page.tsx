import Link from 'next/link'
import { connection } from 'next/server'
import { ActivityFeed } from '@/components/agents/activity-feed'
import { AutoRefresh } from '@/components/auto-refresh'
import { LeadTable } from '@/components/calls/lead-table'
import { FlowLine } from '@/components/overview/flow-line'
import { Radar } from '@/components/overview/radar'
import { Ticker } from '@/components/overview/ticker'
import { OpportunityRoute } from '@/components/overview/opportunity-route'
import { Avatar } from '@/components/ui/mark'
import { NotConfigured } from '@/components/ui/page-head'
import { Rolling } from '@/components/ui/rolling'
import { isOpen, isReady, listAgentRuns, listCalls, revenueSummary } from '@/lib/data'
import { formatClock, formatMoney, STATUS_LABELS } from '@/lib/utils'

export default async function Overview() {
  // Översikten ska alltid läsas vid anropet, aldrig förrenderas vid bygget.
  await connection()
  if (!isReady()) return <NotConfigured />

  const [calls, runs] = await Promise.all([listCalls(), listAgentRuns({ limit: 6 })])
  const sum = revenueSummary(calls)
  const processing = calls.filter((c) => c.status === 'uploaded' || c.status === 'transcribing' || c.status === 'analyzing')
  const analyzed = calls.filter((c) => c.status === 'done')
  const leads = analyzed.filter((c) => c.is_lead)
  const open = calls.filter((c) => isOpen(c) && c.lead_status === 'new').sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  const pipeline = calls.filter(isOpen).reduce((s, c) => s + (c.deal_value ?? 0), 0)
  const newest = [...open].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]

  // Öppna leads per säljare, störst värde först.
  const sellers = [...new Set(calls.filter(isOpen).map((c) => c.seller_name ?? 'Ingen säljare'))]
    .map((name) => {
      const mine = calls.filter((c) => isOpen(c) && (c.seller_name ?? 'Ingen säljare') === name)
      return { name, count: mine.length, value: mine.reduce((s, c) => s + (c.deal_value ?? 0), 0) }
    })
    .sort((a, b) => b.value - a.value)

  return (
    <div className="space-y-6">
      <AutoRefresh active={processing.length > 0} />
      <h1 className="sr-only">Översikt</h1>

      <section className="card card-glow overflow-hidden">
        <div className="grid gap-10 px-6 pt-7 pb-8 sm:px-10 sm:pt-9 lg:grid-cols-[1fr_300px] lg:items-center">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-2 rounded-full bg-ink px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-white uppercase">
                <span className="relative flex size-1.5">
                  <span className="absolute inset-0 animate-ping rounded-full bg-buy" />
                  <span className="relative size-1.5 rounded-full bg-buy" />
                </span>
                Live
              </span>
              <p className="micro">Hittat i samtal idag</p>
            </div>
            <Rolling text={formatMoney(sum.foundToday)} className="display mt-6 text-[56px] sm:text-[96px]" />
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <i className="h-[2px] w-12 rounded-full bg-gold shadow-[0_0_10px_rgb(201_162_58/.7)]" aria-hidden />
              <span className="text-[13px] text-muted">
                {sum.latest ? (
                  <>
                    Senast <span className="text-ink">+{formatMoney(sum.latest.value)}</span> kl {formatClock(sum.latest.at)}
                  </>
                ) : (
                  'Inga leads idag än'
                )}
                {processing.length > 0 && <> · {processing.length} samtal analyseras just nu</>}
              </span>
            </div>
          </div>
          <Radar leads={open} />
        </div>

        <div className="px-6 pt-4 pb-9 sm:px-10">
          <FlowLine
            stops={[
              { label: 'Samtal analyserade', value: String(analyzed.length), note: `${processing.length} pågår` },
              { label: 'Möjligheter', value: String(leads.length), note: `${open.length} att ringa` },
              { label: 'Öppen pipeline', value: formatMoney(pipeline), note: `${formatMoney(sum.weighted)} viktat` },
            ]}
          />
        </div>
        <div className="px-6 sm:px-10">
          <Ticker calls={calls} />
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-3">
        <section className="card p-6">
          <p className="micro">Fördelat till säljare</p>
          <ul className="mt-4 space-y-3">
            {sellers.slice(0, 4).map((s) => (
              <li key={s.name} className="flex items-center gap-3 text-[13.5px]">
                <Avatar name={s.name} />
                <span className="flex-1 truncate">{s.name}</span>
                <span className="font-mono text-xs text-muted tabular-nums">{s.count} st</span>
                <span className="w-24 text-right tabular-nums">{formatMoney(s.value)}</span>
              </li>
            ))}
            {sellers.length === 0 && <li className="text-sm text-muted">Inga öppna leads.</li>}
          </ul>
        </section>
        <section className="card p-6">
          <p className="micro">Att ringa</p>
          <Rolling text={String(sum.toCall)} delay={0.3} className="display mt-3 text-[48px]" />
          <p className="mt-2 text-[13px] text-muted">Bäst först i ringlistan</p>
        </section>
        <section className="card p-6">
          <div className="flex items-center justify-between">
            <p className="micro">Vunnet denna månad</p>
            <span className="tag">{sum.wonCount} vunna</span>
          </div>
          <Rolling text={formatMoney(sum.wonMonth)} delay={0.4} className="display mt-3 text-[48px]" />
          <p className="mt-2 text-[13px] text-muted">
            {sum.atRisk > 0 ? `${formatMoney(sum.atRisk)} hos kunder som kan lämna` : 'Inga affärer i riskzon'}
          </p>
        </section>
      </div>

      {newest?.analysis && (
        <section className="pt-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[15px] text-muted">Senaste möjligheten</p>
              <h2 className="display mt-2 text-[32px] sm:text-[40px]">På väg till rätt säljare</h2>
            </div>
            <Link href={`/calls/${newest.id}`} className="btn btn-ghost">
              Öppna leadet
            </Link>
          </div>
          <OpportunityRoute
            call={newest}
            others={[
              ...sellers
                .filter((s) => s.name !== newest.seller_name)
                .slice(0, 1)
                .map((s) => ({ name: s.name, note: `${s.count} leads`, tags: ['Annan säljare'] })),
              { name: 'Uppföljningsagenten', note: 'Mejlutkast', tags: ['AI-agent'], ai: true },
            ]}
          />
        </section>
      )}

      {processing.length > 0 && (
        <section className="card p-6">
          <p className="micro">Analyseras nu</p>
          <ul className="mt-3">
            {processing.map((c) => (
              <li key={c.id} className="flex justify-between gap-3 border-t border-line py-2.5 text-[13px] first:border-t-0">
                <span className="truncate">
                  {c.seller_name ? `${c.seller_name} · ` : ''}
                  {c.file_name}
                </span>
                <span className="flex items-center gap-2 whitespace-nowrap text-muted">
                  <i className="size-1.5 animate-pulse rounded-full bg-gold" />
                  {STATUS_LABELS[c.status]}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 pt-4 lg:grid-cols-[7fr_5fr]">
        <section className="card overflow-hidden">
          <div className="flex items-baseline justify-between px-6 pt-5 pb-3">
            <p className="micro">Ringlista</p>
            <Link href="/ringlista" className="text-xs text-muted hover:text-ink">
              Visa alla
            </Link>
          </div>
          {open.length ? (
            <LeadTable calls={open.slice(0, 5)} />
          ) : (
            <p className="border-t border-line px-6 py-6 text-sm text-muted">
              Inga öppna leads. Nya samtal med missade affärer hamnar här, med det mest lovande överst.
            </p>
          )}
        </section>
        <section className="card px-6 pt-5 pb-2">
          <div className="flex items-baseline justify-between pb-1">
            <p className="micro">Agenternas senaste steg</p>
            <Link href="/agenter" className="text-xs text-muted hover:text-ink">
              Alla agenter
            </Link>
          </div>
          <ActivityFeed runs={runs} empty="Agenterna har inte gjort något än." />
        </section>
      </div>
    </div>
  )
}
