/** Poängen som en mjuk etikett: grön när den är hög, grå annars. */
export function Score({ value, large = false }: { value: number | null; large?: boolean }) {
  if (value == null) return <span className="text-sm text-faint">–</span>
  const tone = value >= 75 ? 'bg-ok-soft text-ok' : value >= 50 ? 'bg-chip text-ink' : 'bg-chip text-muted'
  return (
    <span
      className={`inline-block rounded-full text-center font-mono tabular-nums ${tone} ${
        large ? 'min-w-14 px-3 py-1.5 text-[17px]' : 'min-w-10 px-2.5 py-0.5 text-[12.5px]'
      }`}
      title={`Sannolikhet ${value} av 100`}
    >
      {value}
    </span>
  )
}

export const confidence = (score: number | null) =>
  (score ?? 0) >= 75 ? 'Hög säkerhet' : (score ?? 0) >= 50 ? 'Medelhög säkerhet' : 'Låg säkerhet'
