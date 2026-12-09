import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { CallSteps } from '@/components/customer/call-steps'
import { CustomerTimeline } from '@/components/customer/customer-timeline'
import { DeleteConfirm } from '@/components/privacy/delete-confirm'
import { Avatar } from '@/components/ui/mark'
import { Dial } from '@/components/ui/dial'
import { NotConfigured } from '@/components/ui/page-head'
import { Rolling } from '@/components/ui/rolling'
import { isReady, listCalls } from '@/lib/data'
import { findCustomer, shortDate } from '@/lib/customers'
import { canDelete } from '@/lib/privacy'
import { formatMoney, SIGNAL_COLORS, SIGNAL_LABELS } from '@/lib/utils'

export default async function CustomerPage({ params }: { params: Promise<{ key: string }> }) {
  await connection()
  if (!isReady()) return <NotConfigured />
  const { key } = await params
  const [rows, mayDelete] = await Promise.all([listCalls(), canDelete()])
  const customer = findCustomer(rows, key)
  if (!customer) notFound()

  const { calls, latest, events } = customer
  const first = calls[0]
  const won = events.filter((e) => e.status === 'won')
  const types = [...new Set(calls.flatMap((c) => c.analysis?.signals.map((s) => s.type) ?? []))]

  return (
    <div className="space-y-6">
      <Link href="/kunder" className="text-[13px] text-muted hover:text-ink">
        ← Kunder
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-8 pt-2">
        <div className="min-w-0">
          <p className="micro">
            Kund
            <span className="ml-2 normal-case tracking-normal text-faint">
              {calls.length === 1 ? 'Ett samtal' : `${calls.length} samtal`} sedan {shortDate(customer.firstAt)}
            </span>
          </p>
          <h1 className="display mt-3 text-[40px] sm:text-[56px]">{customer.company}</h1>
          <p className="mt-3 text-[14px] text-muted">
            {[customer.contact !== customer.company && customer.contact, customer.phone].filter(Boolean).join(' · ') || 'Ingen kontakt angiven'}
          </p>
          {customer.sellers.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              {customer.sellers.map((s) => (
                <span key={s} className="flex items-center gap-2 text-[13px] text-muted">
                  <Avatar name={s} className="size-7 text-[10.5px]" />
                  {s}
                </span>
              ))}
              {won.length > 0 && (
                <span className="tag tag-soft">
                  {won.length === 1 ? 'En vunnen affär' : `${won.length} vunna affärer`} ·{' '}
                  {formatMoney(won.reduce((s, e) => s + (e.value ?? 0), 0))}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex items-end gap-8">
          <div className="text-right">
            <p className="micro">Öppet värde</p>
            {customer.openValue > 0 ? (
              <Rolling text={formatMoney(customer.openValue)} className="display mt-2 text-[36px]" />
            ) : (
              <p className="display mt-2 text-[36px] text-faint">0 kr</p>
            )}
          </div>
          <div className="flex flex-col items-center">
            <p className="micro">Senaste chans</p>
            <div className="mt-2">
              <Dial value={latest.score} />
            </div>
          </div>
        </div>
      </header>

      <section className="aurora px-6 pt-7 pb-6 sm:px-10">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[10.5px] tracking-[0.12em] text-white/45 uppercase">Chansen till affär, samtal för samtal</p>
            <p className="mt-2 text-[22px] tracking-[-0.02em] text-white">
              {calls.length > 1 ? (
                <>
                  Från {first.score ?? 0} % den {shortDate(first.created_at)} till{' '}
                  <span className="glow-text text-[#e9d8a6]">{latest.score ?? 0} %</span> den {shortDate(latest.created_at)}
                </>
              ) : (
                <>
                  Ett samtal hittills, <span className="glow-text text-[#e9d8a6]">{latest.score ?? 0} %</span> chans
                </>
              )}
            </p>
            <p className="mt-2 max-w-[560px] text-[13px] leading-relaxed text-white/55">
              Varje punkt är ett samtal, färgad efter den starkaste signalen. Håll över en punkt för att se vad kunden sa, klicka
              för att öppna samtalet.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 font-mono text-[10.5px] text-white/55">
            {types.map((t) => (
              <span key={t} className="flex items-center gap-1.5">
                <i className="size-2 rounded-full" style={{ background: SIGNAL_COLORS[t], boxShadow: `0 0 8px ${SIGNAL_COLORS[t]}` }} />
                {SIGNAL_LABELS[t] ?? t}
              </span>
            ))}
            {events.some((e) => e.status === 'won') && (
              <span className="flex items-center gap-1.5">
                <i className="cust-key cust-key-won" />
                Affär
              </span>
            )}
            {events.some((e) => e.status === 'lost') && (
              <span className="flex items-center gap-1.5">
                <i className="cust-key cust-key-lost" />
                Ingen affär
              </span>
            )}
          </div>
        </div>
        <CustomerTimeline customer={customer} />
      </section>

      <section className="card instr p-6 sm:p-8">
        <h2 className="micro rule mb-6">Samtal för samtal</h2>
        <CallSteps customer={customer} />
      </section>

      {mayDelete && (
        <section className="card-quiet card-pad" aria-labelledby="radera-kunden">
          <h2 id="radera-kunden" className="h-card">
            Radera kunden
          </h2>
          <p className="mt-2 mb-4 max-w-2xl text-[13.5px] leading-relaxed text-muted">
            När kunden ber att bli raderad. Alla samtal med {customer.company} tas bort, även de som inte analyserats, med
            inspelningar, transkript, analyser, återkoppling och agenternas steg. Det som redan skickats till CRM, Slack eller
            mejl påverkas inte.
          </p>
          <DeleteConfirm
            endpoint={`/api/customers/${encodeURIComponent(customer.key)}`}
            name={customer.company}
            label="Radera kunden"
            consequence={`Allt Callmine har sparat om ${customer.company} raderas.`}
            redirectTo="/kunder"
          />
        </section>
      )}
    </div>
  )
}
