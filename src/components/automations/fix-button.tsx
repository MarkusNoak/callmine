'use client'

import { useState } from 'react'

/** Täpper till en lucka med ett klick. */
export function FixButton({ kind, callId, title, label }: { kind: string; callId: string; title: string; label: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle')
  return (
    <button
      type="button"
      className={state === 'done' ? 'btn btn-ghost text-ok' : 'btn'}
      disabled={state === 'busy' || state === 'done'}
      data-fix
      onClick={async () => {
        setState('busy')
        const res = await fetch('/api/gaps/fix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind, callId, title }),
        }).catch(() => null)
        setState(res?.ok ? 'done' : 'failed')
      }}
    >
      {state === 'busy' ? 'Täpper till…' : state === 'done' ? 'Åtgärdat' : state === 'failed' ? 'Försök igen' : label}
    </button>
  )
}
