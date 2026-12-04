'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type Step = 'uploading' | 'processing' | 'done' | 'failed'

interface Item {
  key: string
  name: string
  step: Step
  error?: string
}

const STEP_LABELS: Record<Step, string> = {
  uploading: 'Laddar upp',
  processing: 'Transkriberas och analyseras',
  done: 'Klar',
  failed: 'Misslyckades',
}

const BUCKET = 'recordings'
const CONCURRENCY = 3

async function readError(res: Response) {
  const body = (await res.json().catch(() => null)) as { error?: string } | null
  return body?.error ?? `Fel ${res.status}`
}

export function UploadZone() {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const [items, setItems] = useState<Item[]>([])
  const [dragging, setDragging] = useState(false)

  const patch = (key: string, fields: Partial<Item>) =>
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...fields } : i)))

  async function handleOne(file: File, key: string) {
    try {
      const prepare = await fetch('/api/uploads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name }),
      })
      if (!prepare.ok) throw new Error(await readError(prepare))
      const { id, path, token } = (await prepare.json()) as {
        id: string
        path: string
        token: string
      }

      const { error } = await createClient()
        .storage.from(BUCKET)
        .uploadToSignedUrl(path, token, file)
      if (error) throw new Error(`Uppladdningen misslyckades: ${error.message}`)

      patch(key, { step: 'processing' })
      router.refresh()

      const processed = await fetch(`/api/calls/${id}/process`, { method: 'POST' })
      if (!processed.ok) throw new Error(await readError(processed))

      patch(key, { step: 'done' })
    } catch (err) {
      patch(key, {
        step: 'failed',
        error: err instanceof Error ? err.message : 'Okänt fel',
      })
    } finally {
      router.refresh()
    }
  }

  async function handleFiles(files: File[]) {
    if (files.length === 0) return
    const queue = files.map((file) => ({ file, key: crypto.randomUUID() }))
    setItems((prev) => [
      ...queue.map(({ file, key }) => ({
        key,
        name: file.name,
        step: 'uploading' as const,
      })),
      ...prev,
    ])

    // Några samtal åt gången, så att stora batchar inte slår i API-gränser.
    const workers = Array.from({ length: CONCURRENCY }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        await handleOne(next.file, next.key)
      }
    })
    await Promise.all(workers)
  }

  return (
    <section>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          void handleFiles([...e.dataTransfer.files])
        }}
        className={`w-full rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragging
            ? 'border-emerald-600 bg-emerald-50'
            : 'border-stone-300 bg-white hover:border-stone-400'
        }`}
      >
        <span className="block text-base font-medium">
          Släpp samtalsinspelningar här eller klicka för att välja
        </span>
        <span className="mt-1 block text-sm text-stone-500">
          mp3, wav, m4a, mp4, ogg, webm, flac eller aac. Flera filer går bra.
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="audio/*,video/mp4,.m4a,.flac"
        multiple
        hidden
        onChange={(e) => {
          void handleFiles([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />

      {items.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex items-baseline justify-between gap-4 rounded-md bg-white px-3 py-2"
            >
              <span className="truncate">{item.name}</span>
              <span
                className={
                  item.step === 'failed'
                    ? 'text-red-700'
                    : item.step === 'done'
                      ? 'text-emerald-700'
                      : 'text-stone-500'
                }
              >
                {item.error ?? STEP_LABELS[item.step]}
                {(item.step === 'uploading' || item.step === 'processing') && '…'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
