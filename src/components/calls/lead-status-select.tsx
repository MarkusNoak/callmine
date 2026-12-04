'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { LEAD_STATUS_LABELS } from '@/lib/utils'
import { LEAD_STATUSES, type LeadStatus } from '@/types'

export function LeadStatusSelect({
  id,
  value,
  dealValue,
}: {
  id: string
  value: LeadStatus
  /** Affärens värde, så att firandet i lib/celebrate kan räkna upp det när leadet vinns. */
  dealValue?: number | null
}) {
  const router = useRouter()
  const [current, setCurrent] = useState(value)
  const [failed, setFailed] = useState(false)

  async function change(next: LeadStatus) {
    const previous = current
    setCurrent(next)
    setFailed(false)
    const res = await fetch(`/api/calls/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadStatus: next }),
    })
    if (res.ok) {
      router.refresh()
    } else {
      setCurrent(previous)
      setFailed(true)
    }
  }

  return (
    <label className="flex items-center gap-2 text-[13px]">
      <span className="text-muted">Status</span>
      <select
        value={current}
        onChange={(e) => void change(e.target.value as LeadStatus)}
        data-lead-status
        data-value={dealValue || undefined}
        className="rounded-full bg-chip px-3 py-1 text-[12.5px] outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {LEAD_STATUSES.map((status) => (
          <option key={status} value={status}>
            {LEAD_STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      {failed && <span className="text-bad">Kunde inte spara</span>}
    </label>
  )
}
