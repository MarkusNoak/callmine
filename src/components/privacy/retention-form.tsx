'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  AUDIO_RETENTION_OPTIONS,
  retentionLabel,
  TRANSCRIPT_RETENTION_OPTIONS,
} from '@/lib/privacy-options'

const encode = (v: number | null) => (v == null ? 'keep' : String(v))
const decode = (v: string) => (v === 'keep' ? null : Number(v))

/** Gallringstiderna för ljud och transkript. Sparas direkt när ett val ändras. */
export function RetentionForm({
  audioDays,
  transcriptDays,
  locked,
}: {
  audioDays: number | null
  transcriptDays: number | null
  /** Bara administratörer kan ändra. */
  locked: boolean
}) {
  const router = useRouter()
  const [value, setValue] = useState({ audioDays, transcriptDays })
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'demo' | 'failed'>('idle')

  async function save(next: typeof value) {
    const previous = value
    setValue(next)
    setStatus('saving')
    const res = await fetch('/api/privacy/retention', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    }).catch(() => null)
    const body = (await res?.json().catch(() => null)) as { demo?: boolean } | null
    if (!res?.ok) {
      setValue(previous)
      setStatus('failed')
      return
    }
    setStatus(body?.demo ? 'demo' : 'saved')
    router.refresh()
  }

  const select = 'field w-full max-w-[220px]'

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="label">Ljud</span>
          <select
            className={`${select} mt-1.5`}
            value={encode(value.audioDays)}
            disabled={locked || status === 'saving'}
            onChange={(e) => void save({ ...value, audioDays: decode(e.target.value) })}
          >
            {AUDIO_RETENTION_OPTIONS.map((d) => (
              <option key={encode(d)} value={encode(d)}>
                {retentionLabel(d)}
              </option>
            ))}
          </select>
          <span className="mt-1.5 block text-[12px] text-muted">Inspelningen raderas. Analysen står kvar.</span>
        </label>
        <label className="block">
          <span className="label">Transkript</span>
          <select
            className={`${select} mt-1.5`}
            value={encode(value.transcriptDays)}
            disabled={locked || status === 'saving'}
            onChange={(e) => void save({ ...value, transcriptDays: decode(e.target.value) })}
          >
            {TRANSCRIPT_RETENTION_OPTIONS.map((d) => (
              <option key={encode(d)} value={encode(d)}>
                {retentionLabel(d)}
              </option>
            ))}
          </select>
          <span className="mt-1.5 block text-[12px] text-muted">Texten töms. Signaler, värde och samtalsmått står kvar.</span>
        </label>
      </div>
      <p role="status" className="text-[12.5px] text-muted">
        {locked
          ? 'Bara administratörer kan ändra gallringen.'
          : status === 'saving'
            ? 'Sparar…'
            : status === 'saved'
              ? 'Sparat. Gallringen körs en gång per natt.'
              : status === 'demo'
                ? 'Exempelläget sparar inget.'
                : status === 'failed'
                  ? 'Kunde inte spara. Försök igen.'
                  : 'Gallringen körs en gång per natt.'}
      </p>
    </div>
  )
}
