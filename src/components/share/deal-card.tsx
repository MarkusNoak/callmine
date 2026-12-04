import { Mark } from '@/components/ui/mark'
import type { DealOfWeek, ShareOptions } from '@/lib/share/deal-of-week'
import { cardText } from '@/lib/share/deal-of-week'

/**
 * Kortet som HTML, ritat som PNG-bilden: samma proportioner och samma text.
 * Fälten som reglagen ändrar har data-attribut, så att de kan bytas direkt i DOM:en.
 */
export function DealCard({ deal, options }: { deal: DealOfWeek; options: ShareOptions }) {
  const t = cardText(deal, options)
  return (
    <div className="deal-card-wrap">
      <article className="deal-card" data-kind={deal.kind} aria-label={t.title}>
        <header className="deal-card-top">
          <span className="deal-card-eyebrow">
            {t.title} · {t.label}
          </span>
          <span className="deal-card-pill">{t.status}</span>
        </header>
        <div className="deal-card-main">
          <p className="deal-card-value">{t.value}</p>
          <p className="deal-card-customer" data-deal="customer">
            {t.customer}
          </p>
          <p className="deal-card-seller" data-deal="seller">
            {t.seller}
          </p>
        </div>
        <footer className="deal-card-foot">
          <blockquote className="deal-card-quote" hidden={!t.quote}>
            <span>Kunden sa</span>
            <q data-deal="quote">{t.quote}</q>
          </blockquote>
          <div className="deal-card-side">
            <p className="deal-card-days">{t.days}</p>
            <p className="deal-card-note">{t.daysNote}</p>
            <p className="deal-card-brand">
              <Mark className="deal-card-mark" />
              Hittad av Callmine
            </p>
          </div>
        </footer>
      </article>
    </div>
  )
}
