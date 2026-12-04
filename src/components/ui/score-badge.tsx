export function ScoreBadge({ score }: { score: number | null }) {
  if (score == null) return <span className="text-stone-400">–</span>

  const tone =
    score >= 80
      ? 'bg-emerald-600 text-white'
      : score >= 50
        ? 'bg-amber-400 text-stone-900'
        : 'bg-stone-200 text-stone-600'

  return (
    <span
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${tone}`}
      title="Sannolikhet att ett uppföljande samtal ger resultat"
    >
      {score}
    </span>
  )
}
