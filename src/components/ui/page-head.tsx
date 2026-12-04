export function PageHead({ title, lede, children }: { title: string; lede?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-medium tracking-[-0.035em]">{title}</h1>
        {lede && <p className="mt-1 max-w-2xl text-sm text-muted">{lede}</p>}
      </div>
      {children}
    </div>
  )
}

export function NotConfigured() {
  return (
    <div className="card max-w-xl p-6">
      <h1 className="text-lg font-medium">Appen är inte konfigurerad</h1>
      <p className="mt-2 text-sm text-muted">
        Kopiera <code>.env.local.example</code> till <code>.env.local</code>, fyll i nycklarna och
        starta om. Vill du se appen med exempeldata, sätt <code>DEMO_MODE=1</code>.
      </p>
    </div>
  )
}
