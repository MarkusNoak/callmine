import Link from 'next/link'
import { connection } from 'next/server'
import { CustomerSpark } from '@/components/customer/customer-spark'
import { EmptyState } from '@/components/ui/empty-state'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { SignalTag } from '@/components/ui/tag'
import { isReady, listCalls } from '@/lib/data'
import { customerHref, groupCustomers, strongestSignal } from '@/lib/customers'
import { formatDate, formatMoney } from '@/lib/utils'

export default async function Customers() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const customers = groupCustomers(await listCalls())

  return (
    <div className="page-stack">
      <PageHead
        eyebrow="Kunder"
        title="Varje kund, samtal för samtal"
        lede="Alla samtal med samma bolag samlade, så att du ser hur chansen till affär har rört sig över tid."
      />

      {customers.length === 0 ? (
        <EmptyState title="Kunderna samlas här efter första samtalet" firstRun>
          <p>
            Alla samtal med samma bolag läggs ihop till en kund, så att du ser hur chansen till affär rör sig från samtal till samtal.
            Det räcker med ett analyserat samtal för att komma igång.
          </p>
        </EmptyState>
      ) : (
        <section className="card overflow-hidden">
          <div className="card-head">
            <h2 className="micro">Senast kontaktade först</h2>
            <span className="text-xs text-muted">{customers.length} kunder</span>
          </div>
          <ul>
            {customers.map((c) => {
              const top = strongestSignal(c.latest.analysis?.signals)
              return (
                <li key={c.key} className="border-t border-line">
                  <Link
                    href={customerHref(c.key)}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1 px-6 py-4 transition-colors hover:bg-white/[.025] md:grid-cols-[minmax(0,1fr)_110px_140px_96px_120px_56px]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[14.5px] text-ink">{c.company}</span>
                      <span className="block truncate text-[12.5px] text-muted">
                        {[c.contact !== c.company && c.contact, c.sellers.join(', ')].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    <span className="hidden md:block">{top ? <SignalTag type={top.type} /> : <span className="text-xs text-faint">Inga signaler</span>}</span>
                    <span className="hidden text-[12.5px] text-muted md:block">
                      {c.calls.length === 1 ? 'Ett samtal' : `${c.calls.length} samtal`}
                      <span className="block text-faint">{formatDate(c.lastAt)}</span>
                    </span>
                    <span className="hidden md:block">
                      <CustomerSpark calls={c.calls} current={c.latest.id} />
                    </span>
                    <span className="hidden text-right font-mono text-[13px] tabular-nums md:block">
                      {c.openValue > 0 ? <span className="money">{formatMoney(c.openValue)}</span> : <span className="text-faint">–</span>}
                    </span>
                    <span className="text-right font-mono text-[14px] tabular-nums text-ink">{c.latest.score != null ? `${c.latest.score} %` : '–'}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </div>
  )
}
