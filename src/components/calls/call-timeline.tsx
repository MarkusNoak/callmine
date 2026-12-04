import type { Analysis } from '@/lib/analyze'
import { formatTime, SIGNAL_COLORS, SIGNAL_LABELS } from '@/lib/utils'
import type { Turn } from '@/types'

export const toSeconds = (mmss: string) => {
  const [m, s] = mmss.split(':').map(Number)
  return (m || 0) * 60 + (s || 0)
}

/**
 * Samtalet som två tunna spår, säljare överst och kund under, med numrerade
 * markeringar där signalerna sades. Numren återkommer på citaten nedanför.
 */
export function CallTimeline({
  turns,
  duration,
  seller,
  signals,
}: {
  turns: Turn[]
  duration: number
  seller: string | undefined
  signals: Analysis['signals']
}) {
  const total = Math.max(duration, ...turns.map((t) => t.end), 1)
  const pct = (s: number) => `${Math.min(100, (s / total) * 100).toFixed(2)}%`

  return (
    <div>
      <div className="relative pt-7">
        {signals.map((s, i) => (
          <span
            key={i}
            className="absolute top-0 -translate-x-1/2"
            style={{ left: pct(toSeconds(s.timestamp)) }}
            title={`${SIGNAL_LABELS[s.type] ?? s.type} vid ${s.timestamp}`}
          >
            <span
              className="flex size-5 items-center justify-center rounded-full text-[10.5px] font-semibold text-white ring-[3px] ring-white"
              style={{ background: SIGNAL_COLORS[s.type] }}
            >
              {i + 1}
            </span>
          </span>
        ))}
        <div className="relative space-y-1.5 rounded-xl bg-[#f4f5f9] px-0 py-2.5">
          {signals.map((s, i) => (
            <i
              key={i}
              className="absolute -top-2 bottom-0 w-px"
              style={{ left: pct(toSeconds(s.timestamp)), background: SIGNAL_COLORS[s.type], opacity: 0.5 }}
            />
          ))}
          {[true, false].map((isSeller) => (
            <div key={String(isSeller)} className="relative h-1.5">
              {turns
                .filter((t) => (t.speaker === seller) === isSeller)
                .map((t, i) => (
                  <i
                    key={i}
                    className={`absolute inset-y-0 rounded-full ${isSeller ? 'bg-accent' : 'bg-[#22c3e6]'}`}
                    style={{ left: pct(t.start), width: `max(3px, ${pct(t.end - t.start)})` }}
                  />
                ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-faint">
        <span>00:00</span>
        <span className="flex gap-4 font-sans text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <i className="h-1.5 w-3 rounded-full bg-accent" />
            Säljare
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-1.5 w-3 rounded-full bg-[#22c3e6]" />
            Kund
          </span>
        </span>
        <span>{formatTime(total)}</span>
      </div>
    </div>
  )
}
