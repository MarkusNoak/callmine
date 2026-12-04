'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

/** Säljaren markerar att mejlutkastet är granskat och skickat. */
export function ApproveButton({ id }: { id: string }) {
  const router = useRouter()
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  return (
    <button
      type="button"
      className="btn btn-ghost"
      disabled={state === 'busy'}
      onClick={async () => {
        setState('busy')
        const res = await fetch(`/api/agent-runs/${id}`, { method: 'PATCH' })
        if (res.ok) router.refresh()
        else setState('failed')
      }}
    >
      {state === 'failed' ? 'Kunde inte spara' : 'Markera som skickat'}
    </button>
  )
}
