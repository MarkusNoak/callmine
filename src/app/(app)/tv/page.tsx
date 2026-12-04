import type { Metadata } from 'next'
import { connection } from 'next/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { customerOf } from '@/components/calls/lead-table'
import { PipelineMap } from '@/components/calls/pipeline-map'
import { LiveDemo } from '@/components/live-demo'
import { TvClock } from '@/components/tv/clock'
import { TvControls } from '@/components/tv/controls'
import { TvFeed, type TvFeedItem } from '@/components/tv/feed'
import { Avatar, Mark } from '@/components/ui/mark'
import { NotConfigured } from '@/components/ui/page-head'
import { Rolling } from '@/components/ui/rolling'
import { isDemo, isOpen, isReady, listCalls, revenueSummary } from '@/lib/data'
import { formatClock, formatMoney, SIGNAL_COLORS, SIGNAL_LABELS, stockholmDay } from '@/lib/utils'

export const metadata: Metadata = { title: 'TV-läge · Callmine' }

/** Helskärm för säljgolvets TV: stora tal, stjärnkartan, flödet och månadens topplista. */
export default async function TvMode() {
  // Skärmen ska alltid visa läget nu, aldrig en förrenderad bild.
  await connection()
  if (!isReady()) return <NotConfigured />

  const calls = await listCalls()
  const sum = revenueSummary(calls)
  const demo = isDemo()
  const month = stockholmDay(new Date()).slice(0, 7)
  const leads = calls.filter((c) => c.status === 'done' && c.is_lead)

  const feed: TvFeedItem[] = [...leads]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 14)
    .map((c) => {
      const type = c.analysis?.signals[0]?.type ?? ''
      const person = c.analysis?.company ? c.analysis.customer_name : null
      return {
        id: c.id,
        title: customerOf(c),
        sub: [person, c.seller_name].filter(Boolean).join(' · '),
        value: c.deal_value ? formatMoney(c.deal_value) : '–',
        signal: SIGNAL_LABELS[type] ?? 'Lead',
        color: SIGNAL_COLORS[type] ?? 'var(--color-gold-soft)',
        at: formatClock(c.created_at),
      }
    })

  // Månadens säljare: vunnet först, öppet värde avgör vid lika.
  const wonThisMonth = (c: (typeof calls)[number]) =>
    c.lead_status === 'won' && stockholmDay(c.lead_status_changed_at ?? c.created_at).startsWith(month)
  const sellers = [...new Set(leads.map((c) => c.seller_name).filter((n): n is string => !!n))]
    .map((name) => {
      const mine = leads.filter((c) => c.seller_name === name)
      const open = mine.filter(isOpen)
      const won = mine.filter(wonThisMonth)
      return {
        name,
        won: won.reduce((s, c) => s + (c.deal_value ?? 0), 0),
        wonCount: won.length,
        open: open.reduce((s, c) => s + (c.deal_value ?? 0), 0),
        openCount: open.length,
      }
    })
    .sort((a, b) => b.won - a.won || b.open - a.open)
    .slice(0, 5)
  const topWon = Math.max(...sellers.map((s) => s.won), 1)

  return (
    <div className="tv">
      {demo ? <LiveDemo /> : <AutoRefresh active seconds={15} />}
      <h1 className="sr-only">TV-läge</h1>

      <header className="tv-head">
        <div className="flex items-center gap-[1.2vw]">
          <Mark className="tv-mark" />
          <span className="tv-brand">Callmine</span>
          <span className="tv-live">
            <i aria-hidden />
            Live
          </span>
        </div>
        <TvClock />
        <TvControls />
      </header>

      <section className="tv-stats" aria-label="Nyckeltal">
        <div className="tv-stat card card-glow">
          <p className="tv-label">Hittat i dag</p>
          <Rolling
            text={formatMoney(sum.foundToday)}
            live="found"
            value={sum.foundToday}
            format="money"
            className="tv-big display glow-text"
          />
          <p className="tv-note">
            {sum.latest ? `Senast +${formatMoney(sum.latest.value)} kl ${formatClock(sum.latest.at)}` : 'Inga leads i dag än'}
          </p>
        </div>
        <div className="tv-stat card">
          <p className="tv-label">Viktad pipeline</p>
          <Rolling
            text={formatMoney(Math.round(sum.weighted))}
            live="weighted"
            value={Math.round(sum.weighted)}
            format="money"
            delay={0.15}
            className="tv-big display glow-text"
          />
          <p className="tv-note">{sum.openCount} öppna affärer, värde gånger chans</p>
        </div>
        <div className="tv-stat card">
          <p className="tv-label">Vunnet denna månad</p>
          <Rolling
            text={formatMoney(sum.wonMonth)}
            value={sum.wonMonth}
            format="money"
            delay={0.3}
            className="tv-big display glow-text"
          />
          <p className="tv-note">{sum.wonCount === 1 ? '1 vunnen affär' : `${sum.wonCount} vunna affärer`}</p>
        </div>
      </section>

      <div className="tv-main">
        <div className="tv-map">
          <PipelineMap calls={calls} />
        </div>

        <section className="tv-panel card" aria-label="Nya möjligheter">
          <div className="tv-panel-head">
            <p className="tv-label">Nya möjligheter</p>
            <span className="tv-sub">Senaste först</span>
          </div>
          <TvFeed items={feed} live={demo} />
        </section>

        <section className="tv-panel card" aria-label="Månadens säljare">
          <div className="tv-panel-head">
            <p className="tv-label">Månadens säljare</p>
            <span className="tv-sub">Vunnet</span>
          </div>
          <ol className="tv-board">
            {sellers.map((s, i) => (
              <li key={s.name} data-live-seller className={i === 0 ? 'tv-board-top' : undefined}>
                <span className="tv-rank">{i + 1}</span>
                <Avatar name={s.name} className={`tv-avatar ${i === 0 ? 'bg-gold-soft text-paper' : ''}`} />
                <span className="min-w-0 flex-1">
                  <span className="tv-board-name">{s.name}</span>
                  <span className="tv-board-meta">
                    <span data-live-seller-count>{s.openCount} leads</span> ·{' '}
                    <Rolling text={formatMoney(s.open)} value={s.open} format="money" hook="live-seller-value" /> öppet
                  </span>
                  <span className="tv-board-track" aria-hidden>
                    <i style={{ width: `${(s.won / topWon) * 100}%` }} />
                  </span>
                </span>
                <span className="tv-board-value">{formatMoney(s.won)}</span>
              </li>
            ))}
            {sellers.length === 0 && <li className="tv-empty">Inga säljare med leads än.</li>}
          </ol>
        </section>
      </div>
    </div>
  )
}
