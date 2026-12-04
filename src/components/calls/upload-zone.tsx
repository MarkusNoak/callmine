'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { loadShowData } from '@/app/(app)/ladda-upp/actions'
import { analysisShow, type ShowData } from '@/lib/analysis-show'
import { createClient } from '@/lib/supabase/client'

type Step = 'uploading' | 'processing' | 'done' | 'failed'

interface Item {
  key: string
  name: string
  step: Step
  error?: string
  /** Samtalets id när det är klart, för länken. */
  id?: string
  /** Det riktiga resultatet, så att analysen kan spelas upp igen. */
  show?: ShowData | null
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
  // Hur många filer som analyseras just nu, och om showen redan spelar ett riktigt resultat från omgången.
  const pending = useRef(0)
  const shownReal = useRef(false)

  const patch = (key: string, fields: Partial<Item>) =>
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...fields } : i)))

  async function handleOne(file: File, key: string) {
    let counted = false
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

      // Medan samtalet analyseras spelas exemplet, tydligt märkt som exempel.
      pending.current++
      counted = true
      const show = analysisShow()
      if (show && !shownReal.current && show.state !== 'waiting') show.wait(file.name)

      const processed = await fetch(`/api/calls/${id}/process`, { method: 'POST' })
      if (!processed.ok) throw new Error(await readError(processed))

      // Det riktiga resultatet ersätter exemplet. Går det inte att hämta visas bara status.
      const data = await loadShowData(id).catch(() => null)
      pending.current--
      counted = false
      patch(key, { step: 'done', id, show: data })
      if (data && show && !shownReal.current) {
        shownReal.current = true
        show.play(data, file.name)
      } else if (show?.state === 'waiting' && pending.current === 0) {
        show.close()
      }
    } catch (err) {
      if (counted) pending.current--
      patch(key, {
        step: 'failed',
        error: err instanceof Error ? err.message : 'Okänt fel',
      })
      const show = analysisShow()
      if (show?.state === 'waiting' && pending.current === 0) show.close()
    } finally {
      router.refresh()
    }
  }

  async function handleFiles(files: File[]) {
    if (files.length === 0) return
    if (pending.current === 0) shownReal.current = false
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
        className={`card w-full px-6 py-14 text-center transition ${
          dragging ? 'ring-2 ring-accent' : 'hover:bg-white/[0.04]'
        }`}
      >
        <span className="mx-auto mb-4 flex size-11 items-center justify-center rounded-full bg-chip text-ink">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>
        </span>
        <span className="block text-[17px] tracking-[-0.01em]">
          Släpp samtalsinspelningar här eller klicka för att välja
        </span>
        <span className="mt-1 block text-sm text-muted">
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
        <ul className="card mt-3 overflow-hidden text-[13px]">
          {items.map((item) => (
            <li
              key={item.key}
              className="flex items-baseline justify-between gap-4 border-t border-line px-5 py-3 first:border-t-0"
            >
              <span className="truncate">{item.name}</span>
              <span className="flex shrink-0 items-baseline gap-3">
                <span
                  className={
                    item.step === 'failed'
                      ? 'text-bad'
                      : item.step === 'done'
                        ? 'text-ok'
                        : 'text-muted'
                  }
                >
                  {item.error ?? STEP_LABELS[item.step]}
                  {(item.step === 'uploading' || item.step === 'processing') && '…'}
                </span>
                {item.show && (
                  <button
                    type="button"
                    className="text-muted underline-offset-4 hover:text-ink hover:underline"
                    onClick={() => item.show && analysisShow()?.play(item.show, item.name)}
                  >
                    Visa analysen
                  </button>
                )}
                {item.id && item.step === 'done' && (
                  <Link href={`/calls/${item.id}`} className="underline-offset-4 hover:underline">
                    Öppna
                  </Link>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
