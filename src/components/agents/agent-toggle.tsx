'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function AgentToggle({
  id,
  enabled,
  soon = false,
  locked = false,
}: {
  id: string
  enabled: boolean
  /** Agenten är inte byggd än. */
  soon?: boolean
  /** Går inte att ändra, t.ex. i exempelläget. */
  locked?: boolean
}) {
  const router = useRouter()
  const [on, setOn] = useState(enabled)
  const [failed, setFailed] = useState(false)

  async function toggle() {
    const next = !on
    setOn(next)
    setFailed(false)
    const res = await fetch(`/api/agents/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: next }),
    })
    if (res.ok) router.refresh()
    else {
      setOn(!next)
      setFailed(true)
    }
  }

  return (
    <span className="flex items-center gap-2">
      {failed && <span className="text-xs text-bad">Kunde inte spara</span>}
      <span className="text-xs text-muted">{soon ? 'Kommer snart' : on ? 'Aktiv' : 'Pausad'}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={on ? 'Pausa agenten' : 'Aktivera agenten'}
        disabled={soon || locked}
        onClick={() => void toggle()}
        className="relative h-[18px] w-[30px] shrink-0 rounded-full bg-[#dfe2ec] transition-colors aria-checked:bg-accent disabled:opacity-40"
      >
        <span
          className={`absolute top-[3px] left-[3px] size-3 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-3' : ''}`}
        />
      </button>
    </span>
  )
}
