export function PageHead({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow?: string
  title: string
  lede?: string
  children?: React.ReactNode
}) {
  return (
    <div className="page-head flex flex-wrap items-end justify-between gap-6 pt-4 pb-4 max-sm:pt-1 max-sm:pb-2">
      <div className="max-w-2xl">
        {eyebrow && <p className="micro mb-4">{eyebrow}</p>}
        <h1 className="h-page">{title}</h1>
        {lede && <p className="lede mt-4">{lede}</p>}
      </div>
      {children}
    </div>
  )
}

export function NotConfigured() {
  return (
    <div className="card max-w-xl p-6">
      <h1 className="text-lg">Appen är inte konfigurerad</h1>
      <p className="mt-2 text-sm text-muted">
        Kopiera <code>.env.local.example</code> till <code>.env.local</code>, fyll i nycklarna och
        starta om. Vill du se appen med exempeldata, sätt <code>DEMO_MODE=1</code>.
      </p>
    </div>
  )
}
