import type { CallFeedback } from '@/lib/learning/types'
import { formatMoney } from '@/lib/utils'

/**
 * Markeringen för "Stämmer det?" och "Rätta värdet". Beteendet ligger i
 * lib/feedback-ui.ts (ren DOM), som kopplas in med <FeedbackMount />.
 * Samma markering fungerar därför i den statiska förhandsvisningen.
 */

const Check = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-3">
    <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
const Cross = () => (
  <svg viewBox="0 0 16 16" aria-hidden className="size-3">
    <path d="M4.5 4.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
)

export function SignalFeedback({
  callId,
  index,
  type,
  current,
}: {
  callId: string
  index: number
  type: string
  current?: CallFeedback
}) {
  const verdict = current?.verdict ?? ''
  return (
    <div
      className="fb"
      data-feedback
      data-call-id={callId}
      data-kind="signal"
      data-target={JSON.stringify({ index, type })}
      data-verdict={verdict}
      role="group"
      aria-label={`Stämmer signal ${index + 1}?`}
    >
      <span className="fb-label">Stämmer det?</span>
      <button type="button" className="fb-btn" data-feedback-verdict="correct" aria-pressed={verdict === 'correct'} title="Rätt">
        <Check />
        <span className="sr-only">Rätt</span>
      </button>
      <button type="button" className="fb-btn" data-feedback-verdict="wrong" aria-pressed={verdict === 'wrong'} title="Fel">
        <Cross />
        <span className="sr-only">Fel</span>
      </button>
      <span className="fb-status" data-feedback-status aria-live="polite" />
    </div>
  )
}

export function ValueFeedback({ callId, value, corrected }: { callId: string; value: number; corrected: number | null }) {
  return (
    <div
      className="fb fb-value"
      data-feedback
      data-call-id={callId}
      data-kind="value"
      data-value={value}
      data-corrected={corrected ?? undefined}
    >
      <button type="button" className="fb-link" data-feedback-edit>
        Rätta värdet
      </button>
      <form className="fb-form" data-feedback-form hidden>
        <label className="sr-only" htmlFor={`fb-value-${callId}`}>
          Rätt värde i kronor
        </label>
        <input
          id={`fb-value-${callId}`}
          name="value"
          inputMode="numeric"
          autoComplete="off"
          placeholder="Belopp i kr"
          className="fb-input"
        />
        <button type="submit" className="fb-link">
          Spara
        </button>
        <button type="button" className="fb-link" data-feedback-cancel>
          Avbryt
        </button>
      </form>
      <span className="fb-note" data-feedback-note>
        {corrected != null ? `Rättat till ${formatMoney(corrected)}` : ''}
      </span>
      <span className="fb-status" data-feedback-status aria-live="polite" />
    </div>
  )
}
