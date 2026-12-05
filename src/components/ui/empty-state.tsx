import Link from 'next/link'
import { Icon, type IconName } from './icons'

/** De två vägarna in för en ny organisation: telefonin, eller en fil. */
export function FirstRunActions() {
  return (
    <>
      <Link href="/integrationer" className="btn btn-lg btn-primary">
        <Icon name="phone" size="sm" />
        Koppla telefonin
      </Link>
      <Link href="/ladda-upp" className="btn btn-lg btn-ghost">
        <Icon name="upload" size="sm" />
        Ladda upp ett samtal
      </Link>
    </>
  )
}

/**
 * Tomläget: ett lugnt kort med en kort förklaring och vad man kan göra.
 * `firstRun` ger de två startknapparna. `inline` är för en tom lista inuti
 * ett kort som redan har en rubrik: då blir det bara text, utan egen ram.
 */
export function EmptyState({
  title,
  children,
  icon = 'wave',
  firstRun = false,
  actions,
  inline = false,
}: {
  title: string
  children?: React.ReactNode
  icon?: IconName
  firstRun?: boolean
  actions?: React.ReactNode
  inline?: boolean
}) {
  const buttons = firstRun || actions ? (
    <div className="empty-state-actions">
      {firstRun && <FirstRunActions />}
      {actions}
    </div>
  ) : null

  if (inline) {
    return (
      <div className="border-t border-line px-6 py-6">
        <p className="text-[14px] text-ink">{title}</p>
        {children && <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-muted">{children}</p>}
        {buttons}
      </div>
    )
  }

  return (
    <section className="card-quiet empty-state" aria-label={title}>
      <span className="empty-state-mark" aria-hidden>
        <Icon name={icon} size="lg" />
      </span>
      <h2 className="h-card mt-1">{title}</h2>
      {children && <div className="max-w-xl text-[14px] leading-relaxed text-muted">{children}</div>}
      {buttons}
    </section>
  )
}
