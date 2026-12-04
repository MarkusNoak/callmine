import Link from 'next/link'
import { connection } from 'next/server'
import { customerOf } from '@/components/calls/lead-table'
import { ForecastPanel } from '@/components/insights/forecast'
import { LeakPanel } from '@/components/insights/leak-flow'
import { Avatar } from '@/components/ui/mark'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { Rolling } from '@/components/ui/rolling'
import { SignalTag } from '@/components/ui/tag'
import { isReady, listCalls } from '@/lib/data'
import { forecastMonth } from '@/lib/insights/forecast'
import { leakFlow } from '@/lib/insights/leak'
import { formatMoney, LEAD_STATUS_LABELS } from '@/lib/utils'

/** Det Callmine kostar i månaden, för avkastningen. Sätts per kund. */
const MONTHLY_PRICE = Number(process.env.CALLMINE_MONTHLY_PRICE ?? 4900)

export default async function Results() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const calls = await listCalls()
  const leads = calls.filter((c) => c.status === 'done' && c.is_lead)
  const value = (xs: typeof leads) => xs.reduce((s, c) => s + (c.deal_value ?? 0), 0)
  const contacted = leads.filter((c) => c.lead_status !== 'new' && c.lead_status !== 'dismissed')
  const won = leads.filter((c) => c.lead_status === 'won')
  const wonValue = value(won)
  const months = Math.max(1, new Set(leads.map((c) => c.created_at.slice(0, 7))).size)
  const roi = wonValue / (MONTHLY_PRICE * months)
  const steps = [
    { label: 'Hittade i samtalen', count: leads.length, value: value(leads), note: 'Möjligheter Callmine flaggade' },
    { label: 'Följdes upp', count: contacted.length, value: value(contacted), note: 'Säljaren tog kontakt' },
    { label: 'Vunna', count: won.length, value: wonValue, note: 'Blev affär' },
  ]
  const max = Math.max(steps[0].value, 1)
  const forecast = forecastMonth(calls)
  const leak = leakFlow(calls)

  const sellers = [...new Set(leads.map((c) => c.seller_name ?? 'Ingen säljare'))]
    .map((name) => {
      const mine = leads.filter((c) => (c.seller_name ?? 'Ingen säljare') === name)
      const w = mine.filter((c) => c.lead_status === 'won')
      return { name, found: mine.length, won: w.length, value: value(w), rate: mine.length ? w.length / mine.length : 0 }
    })
    .sort((a, b) => b.value - a.value || b.found - a.found)

  return (
    <div>
      <PageHead
        eyebrow="Resultat"
        title="Kronor som annars hade gått förlorade"
        lede="Varje affär här började som en signal i ett samtal som redan var ringt. Så här mycket har Callmine gett tillbaka."

      >
        <div className="flex flex-wrap gap-2">
          <Link href="/rapport" className="btn btn-ghost">
            Veckorapporten
          </Link>
          <Link href="/veckans-affar" className="btn btn-ghost">
            Veckans affär
          </Link>
        </div>
      </PageHead>

      <section className="card card-glow relative overflow-hidden p-8 sm:p-10">
        <div className="aurora pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div className="relative grid gap-10 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="micro">Vunnet från samtalen</p>
            <Rolling text={formatMoney(wonValue)} className="display glow-text mt-5 text-[56px] sm:text-[88px]" />
            <p className="mt-4 max-w-[520px] text-[14px] text-muted">
              {won.length === 1 ? 'En affär' : `${won.length} affärer`} som började som en missad signal. Värdet bygger på det säljaren satte när affären vanns.
            </p>
          </div>
          <div className="glass-lit rounded-3xl p-6 text-center">
            <p className="micro">Avkastning</p>
            <p className="display glow-text mt-3 text-[64px] text-gold-soft">{roi >= 10 ? Math.round(roi) : roi.toFixed(1)}×</p>
            <p className="mt-1 text-[12px] text-muted">
              mot {formatMoney(MONTHLY_PRICE)} i månaden
            </p>
          </div>
        </div>
      </section>

      <section className="card card-glow instr mt-6 p-6 sm:p-8">
        <LeakPanel flow={leak} uid="leak-resultat" />
      </section>

      <ForecastPanel f={forecast} />

      <section className="card mt-6 p-6 sm:p-8">
        <p className="micro">Från signal till affär</p>
        <div className="mt-6 space-y-6">
          {steps.map((s, i) => (
            <div key={s.label} className="grid items-center gap-3 sm:grid-cols-[200px_1fr_140px]">
              <div>
                <p className="text-[15px]">{s.label}</p>
                <p className="text-[12px] text-faint">{s.note}</p>
              </div>
              <div className="relative h-10 overflow-hidden rounded-xl bg-white/[0.04]">
                <i
                  className="draw absolute inset-y-0 left-0 rounded-xl"
                  style={{
                    width: `${Math.max(3, (s.value / max) * 100)}%`,
                    background: ['linear-gradient(90deg,#3a3b45,#8f93b8)', 'linear-gradient(90deg,#8f93b8,#b9b4ff)', 'linear-gradient(90deg,#b9b4ff,#e9d8a6)'][i],
                    boxShadow: i === 2 ? '0 0 30px rgb(233 216 166 / .5)' : undefined,
                    animationDelay: `${i * 0.2}s`,
                  }}
                />
                <span className="absolute inset-y-0 left-3 flex items-center font-mono text-[12px] text-white">{s.count} st</span>
              </div>
              <p className="text-right text-[17px] tabular-nums">{formatMoney(s.value)}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[5fr_7fr]">
        <section className="card p-6">
          <p className="micro">Per säljare</p>
          <ul className="mt-4 space-y-4">
            {sellers.map((s, i) => (
              <li key={s.name} className="flex items-center gap-3">
                <Avatar name={s.name} className={`size-9 text-[11px] ${i === 0 ? 'bg-gold-soft text-paper' : ''}`} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px]">{s.name}</p>
                  <p className="text-[12px] text-faint">
                    {s.won} av {s.found} vunna · {Math.round(s.rate * 100)} %
                  </p>
                </div>
                <p className="text-[15px] tabular-nums">{formatMoney(s.value)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="card overflow-hidden">
          <p className="micro px-6 pt-5 pb-3">Affärerna</p>
          <ul>
            {[...won, ...contacted.filter((c) => c.lead_status !== 'won')].map((c) => {
              const top = c.analysis?.signals[0]
              return (
                <li key={c.id} className="relative border-t border-line px-6 py-4 transition-colors hover:bg-white/[0.03]">
                  <div className="flex items-center justify-between gap-3">
                    <Link href={`/calls/${c.id}`} className="truncate text-[14px] after:absolute after:inset-0">
                      {customerOf(c)}
                    </Link>
                    <span className="flex items-center gap-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] ${c.lead_status === 'won' ? 'bg-ok-soft text-ok' : 'bg-chip text-muted'}`}>
                        {LEAD_STATUS_LABELS[c.lead_status]}
                      </span>
                      <span className="text-[14px] tabular-nums">{formatMoney(c.deal_value ?? 0)}</span>
                    </span>
                  </div>
                  {top && (
                    <p className="mt-2 flex items-start gap-2 text-[13px] text-muted">
                      <SignalTag type={top.type} />
                      <span className="truncate">”{top.quote}”</span>
                    </p>
                  )}
                </li>
              )
            })}
            {contacted.length === 0 && <li className="border-t border-line px-6 py-6 text-sm text-muted">Inga uppföljda leads än.</li>}
          </ul>
        </section>
      </div>
    </div>
  )
}
