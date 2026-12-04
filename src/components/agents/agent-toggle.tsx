'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function AgentToggle({
  id,
  enabled,
  soon = false,
  locked = false,
  bare = false,
  endpoint,
}: {
  id: string
  enabled: boolean
  /** Agenten är inte byggd än. */
  soon?: boolean
  /** Går inte att ändra, t.ex. i exempelläget. */
  locked?: boolean
  /** Bara reglaget, utan text bredvid. */
  bare?: boolean
  /** Adressen som tar emot ändringen. Standard: agentens. */
  endpoint?: string
}) {
  const router = useRouter()
  const [on, setOn] = useState(enabled)
  const [failed, setFailed] = useState(false)

  async function toggle() {
    const next = !on
    setOn(next)
    setFailed(false)
    const res = await fetch(endpoint ?? `/api/agents/${id}`, {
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
      <span className={bare ? 'sr-only' : 'text-xs text-muted'}>{soon ? 'Kommer snart' : on ? 'Aktiv' : 'Pausad'}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={on ? 'Pausa agenten' : 'Aktivera agenten'}
        disabled={soon || locked}
        onClick={() => void toggle()}
        className="relative h-[22px] w-[38px] shrink-0 rounded-full bg-white/15 transition-colors duration-300 aria-checked:bg-gold aria-checked:shadow-[0_0_16px_rgb(226_192_107/.55)] disabled:cursor-not-allowed"
      >
        <span
          className={`absolute top-[3px] left-[3px] size-4 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/.25)] transition-transform duration-300 ${on ? 'translate-x-4' : ''}`}
        />
      </button>
    </span>
  )
}
