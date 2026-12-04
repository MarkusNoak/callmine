import { SIGNAL_COLORS, SIGNAL_LABELS } from '@/lib/utils'

export function SignalTag({ type, chip = false }: { type: string; chip?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap ${
        chip ? 'rounded-full bg-[#f1f2f8] px-2.5 py-1 text-[#2b2f3d]' : 'text-muted'
      }`}
    >
      <i className="size-1.5 rounded-full" style={{ background: SIGNAL_COLORS[type] ?? 'var(--color-faint)' }} />
      {SIGNAL_LABELS[type] ?? type}
    </span>
  )
}

const PILL = {
  ok: 'bg-ok-soft text-ok',
  wait: 'bg-wait-soft text-wait',
  bad: 'bg-bad-soft text-bad',
  muted: 'bg-[#f1f2f8] text-muted',
  accent: 'bg-accent-soft text-accent-ink',
}

export function Pill({ tone, children }: { tone: keyof typeof PILL; children: React.ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap ${PILL[tone]}`}>
      {children}
    </span>
  )
}
