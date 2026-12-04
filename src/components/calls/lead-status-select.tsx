'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { LEAD_STATUS_LABELS } from '@/lib/utils'
import { LEAD_STATUSES, type LeadStatus } from '@/types'

export function LeadStatusSelect({
  id,
  value,
}: {
  id: string
  value: LeadStatus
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
    <label className="flex items-center gap-2 text-sm">
      <span className="text-stone-500">Status</span>
      <select
        value={current}
        onChange={(e) => void change(e.target.value as LeadStatus)}
        className="rounded-md border border-stone-300 bg-white px-2 py-1"
      >
        {LEAD_STATUSES.map((status) => (
          <option key={status} value={status}>
            {LEAD_STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      {failed && <span className="text-red-700">Kunde inte spara</span>}
    </label>
  )
}
