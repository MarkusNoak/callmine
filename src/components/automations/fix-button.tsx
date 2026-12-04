'use client'

import { useState } from 'react'
import { undo } from '@/lib/undo'

/** Täpper till en lucka med ett klick. Det går att ångra i tio sekunder innan något skickas. */
export function FixButton({
  kind,
  callId,
  title,
  label,
  customer,
}: {
  kind: string
  callId: string
  title: string
  label: string
  customer?: string
}) {
  const [state, setState] = useState<'idle' | 'pending' | 'done' | 'failed'>('idle')
  return (
    <button
      type="button"
      className={state === 'done' || state === 'pending' ? 'btn btn-ghost text-ok' : 'btn'}
      disabled={state !== 'idle' && state !== 'failed'}
      data-fix
      onClick={() => {
        setState('pending')
        undo(
          customer ? `${label} · ${customer}` : label,
          async () => {
            const res = await fetch('/api/gaps/fix', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ kind, callId, title }),
            }).catch(() => null)
            setState(res?.ok ? 'done' : 'failed')
          },
          { onUndo: () => setState('idle') },
        )
      }}
    >
      {state === 'pending' ? 'På väg…' : state === 'done' ? 'Åtgärdat' : state === 'failed' ? 'Försök igen' : label}
    </button>
  )
}
