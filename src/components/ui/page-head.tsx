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
    <div className="mb-10 flex flex-wrap items-end justify-between gap-6 pt-4">
      <div className="max-w-2xl">
        {eyebrow && <p className="mb-3 text-[15px] text-muted">{eyebrow}</p>}
        <h1 className="display text-[40px] sm:text-[52px]">{title}</h1>
        {lede && <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted">{lede}</p>}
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
