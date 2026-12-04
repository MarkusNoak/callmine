export function Kpi({
  label,
  value,
  note,
}: {
  label: string
  value: string
  note?: React.ReactNode
}) {
  return (
    <div className="card px-5 py-4">
      <div className="label">{label}</div>
      <b className="mt-2 block text-[28px] font-medium tracking-[-0.035em] tabular-nums">{value}</b>
      {note && <div className="mt-1.5 text-xs text-muted">{note}</div>}
    </div>
  )
}
