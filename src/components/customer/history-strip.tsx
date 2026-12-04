import Link from 'next/link'
import { customerHref, shortDate, type Customer } from '@/lib/customers'
import { CustomerSpark } from './customer-spark'

/** En smal rad på samtalssidan: kunden har pratats med förut, här är hela historien. */
export function HistoryStrip({ customer, current }: { customer: Customer; current: string }) {
  const n = customer.calls.findIndex((c) => c.id === current) + 1
  const won = customer.events.filter((e) => e.status === 'won').length
  return (
    <Link href={customerHref(customer.key)} className="cust-strip glass group">
      <span className="micro">Kundens historik</span>
      <CustomerSpark calls={customer.calls} current={current} />
      <span className="text-[13px] text-muted">
        {n > 0 && <span className="text-ink">Samtal {n} av {customer.calls.length}</span>}
        {n > 0 ? ' · ' : `${customer.calls.length} samtal · `}
        sedan {shortDate(customer.firstAt)}
        {won > 0 && ` · ${won === 1 ? 'en affär' : `${won} affärer`}`}
      </span>
      <span className="ml-auto text-[12.5px] text-muted transition-colors group-hover:text-ink">Se tidslinjen →</span>
    </Link>
  )
}
