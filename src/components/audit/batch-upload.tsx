'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '@/components/ui/icons'
import { AUDIT_MAX_FILES, type AuditCallProgress } from '@/lib/audit/types'
import { createClient } from '@/lib/supabase/client'

/**
 * Uppladdningen till en samtalsrevision: ett namn och upp till 50 filer.
 * Varje fil går genom samma väg som vanliga uppladdningar (/api/uploads och
 * /api/calls/[id]/process), märkt med revisionen. Två filer åt gången, så att
 * transkriberingen och analysen inte överbelastas. Medan en fil bearbetas
 * frågar sidan servern var den står, så att varje fil visar sitt steg.
 *
 * I exempelläget skrivs ingenting: stegen simuleras och omgången landar i
 * exempelrevisionen.
 */

type Step = 'queued' | 'uploading' | 'transcribing' | 'analysing' | 'done' | 'failed'

interface Item {
  key: string
  name: string
  step: Step
  error?: string
  callId?: string
}

interface Job {
  key: string
  name: string
  file?: File
}

const STEP_LABELS: Record<Step, string> = {
  queued: 'I kö',
  uploading: 'Laddas upp',
  transcribing: 'Transkriberas',
  analysing: 'Analyseras',
  done: 'Klar',
  failed: 'Misslyckades',
}

const BUCKET = 'recordings'
const CONCURRENCY = 2
const POLL_MS = 3000
const EXTENSIONS = ['mp3', 'wav', 'm4a', 'mp4', 'ogg', 'webm', 'flac', 'aac']

const isBusy = (s: Step) => s === 'uploading' || s === 'transcribing' || s === 'analysing'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function readError(res: Response) {
  const body = (await res.json().catch(() => null)) as { error?: string } | null
  return body?.error ?? `Fel ${res.status}`
}

export function BatchUpload({ demo, demoFiles }: { demo: boolean; demoFiles: string[] }) {
  const router = useRouter()
  const nameId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [dragging, setDragging] = useState(false)
  const [auditId, setAuditId] = useState<string | null>(null)
  const [finished, setFinished] = useState(false)

  // Kön och antalet filer som bearbetas just nu. Refs, eftersom de ändras mellan renderingarna.
  const queue = useRef<Job[]>([])
  const active = useRef(0)
  const audit = useRef<string | null>(null)
  const creating = useRef<Promise<string | null> | null>(null)

  const patch = (key: string, fields: Partial<Item>) =>
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, ...fields } : i)))

  const busyCount = items.filter((i) => isBusy(i.step)).length
  const doneCount = items.filter((i) => i.step === 'done').length
  const failedCount = items.filter((i) => i.step === 'failed').length
  const settled = doneCount + failedCount
  const polling = !demo && auditId != null && busyCount > 0

  // Under bearbetningen: hämta samtalens status, så att varje fil visar transkribering eller analys.
  useEffect(() => {
    if (!polling || !auditId) return
    const timer = setInterval(async () => {
      const res = await fetch(`/api/audits/${auditId}`).catch(() => null)
      if (!res?.ok) return
      const { calls } = (await res.json()) as { calls: AuditCallProgress[] }
      const byId = new Map(calls.map((c) => [c.id, c]))
      setItems((prev) =>
        prev.map((i) => {
          const c = i.callId ? byId.get(i.callId) : undefined
          if (!c || !isBusy(i.step) || i.step === 'uploading') return i
          if (c.status === 'transcribing') return { ...i, step: 'transcribing' }
          if (c.status === 'analyzing') return { ...i, step: 'analysing' }
          return i
        }),
      )
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [polling, auditId])

  /** Skapar revisionen första gången filer läggs till. */
  async function ensureAudit(): Promise<string | null> {
    if (audit.current) return audit.current
    if (creating.current) return creating.current
    creating.current = (async () => {
      const res = await fetch('/api/audits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      }).catch(() => null)
      if (!res?.ok) {
        setNameError(res ? await readError(res) : 'Ingen kontakt med servern.')
        creating.current = null
        return null
      }
      const { id } = (await res.json()) as { id: string }
      audit.current = id
      setAuditId(id)
      if (!demo) {
        void fetch(`/api/audits/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'processing' }),
        }).catch(() => null)
      }
      return id
    })()
    return creating.current
  }

  async function simulate(job: Job) {
    patch(job.key, { step: 'uploading' })
    await sleep(350 + Math.random() * 300)
    patch(job.key, { step: 'transcribing' })
    await sleep(1100 + Math.random() * 900)
    patch(job.key, { step: 'analysing' })
    await sleep(900 + Math.random() * 800)
    patch(job.key, { step: 'done' })
  }

  async function processOne(job: Job, id: string) {
    if (demo || !job.file) return simulate(job)
    patch(job.key, { step: 'uploading' })
    const prepare = await fetch('/api/uploads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: job.file.name, auditId: id }),
    })
    if (!prepare.ok) throw new Error(await readError(prepare))
    const { id: callId, path, token } = (await prepare.json()) as { id: string; path: string; token: string }
    patch(job.key, { callId })

    const { error } = await createClient().storage.from(BUCKET).uploadToSignedUrl(path, token, job.file)
    if (error) throw new Error(`Uppladdningen misslyckades: ${error.message}`)

    // Bearbetningen tar några minuter. Under tiden visar pollningen om filen transkriberas eller analyseras.
    patch(job.key, { step: 'transcribing' })
    const processed = await fetch(`/api/calls/${callId}/process`, { method: 'POST' })
    if (!processed.ok) throw new Error(await readError(processed))
    patch(job.key, { step: 'done' })
  }

  async function finish(id: string) {
    if (!demo) {
      await fetch(`/api/audits/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'done' }),
      }).catch(() => null)
    }
    setFinished(true)
    router.refresh()
  }

  /** Startar nästa fil så länge färre än två bearbetas. När kön är tom och inget pågår är omgången klar. */
  function pump(id: string) {
    while (active.current < CONCURRENCY && queue.current.length > 0) {
      const job = queue.current.shift()!
      active.current++
      void processOne(job, id)
        .catch((err: unknown) => patch(job.key, { step: 'failed', error: err instanceof Error ? err.message : 'Okänt fel' }))
        .finally(() => {
          active.current--
          if (active.current === 0 && queue.current.length === 0) void finish(id)
          else pump(id)
        })
    }
  }

  async function add(jobs: Job[]) {
    if (jobs.length === 0) return
    if (!name.trim()) {
      setNameError('Ge revisionen ett namn först, till exempel kundens namn och månad.')
      return
    }
    setNameError(null)
    setNotice(null)

    const room = Math.max(0, AUDIT_MAX_FILES - items.length)
    const taken = jobs.slice(0, room)
    if (jobs.length > room) {
      setNotice(
        `Högst ${AUDIT_MAX_FILES} filer per revision. ${jobs.length - room} ${jobs.length - room === 1 ? 'fil togs' : 'filer togs'} inte med.`,
      )
    }
    if (taken.length === 0) return

    const ok = (j: Job) => !j.file || EXTENSIONS.includes(j.file.name.split('.').pop()?.toLowerCase() ?? '')
    setItems((prev) => [
      ...prev,
      ...taken.map((j) =>
        ok(j)
          ? { key: j.key, name: j.name, step: 'queued' as const }
          : { key: j.key, name: j.name, step: 'failed' as const, error: 'Filtypen stöds inte' },
      ),
    ])
    const valid = taken.filter(ok)
    if (valid.length === 0) return

    setFinished(false)
    const id = await ensureAudit()
    if (!id) {
      const keys = new Set(valid.map((j) => j.key))
      setItems((prev) => prev.filter((i) => !keys.has(i.key)))
      return
    }
    queue.current.push(...valid)
    pump(id)
  }

  const fromFiles = (files: File[]) => add(files.map((file) => ({ key: crypto.randomUUID(), name: file.name, file })))
  const fromDemo = () => add(demoFiles.map((n) => ({ key: crypto.randomUUID(), name: n })))

  const locked = auditId != null
  const running = busyCount > 0 || items.some((i) => i.step === 'queued')
  const progress = items.length ? settled / items.length : 0

  return (
    <div className="page-stack">
      <section className="card card-pad card-pad-lg">
        <label htmlFor={nameId} className="micro">
          1. Namn på revisionen
        </label>
        <input
          id={nameId}
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setNameError(null)
          }}
          readOnly={locked}
          maxLength={160}
          placeholder="Revision Nordvox, december"
          className="mt-3 w-full border-b border-line bg-transparent pb-2 text-[22px] tracking-[-0.02em] outline-none placeholder:text-faint read-only:text-muted"
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? `${nameId}-err` : undefined}
        />
        {nameError ? (
          <p id={`${nameId}-err`} role="alert" className="mt-2 text-[13px] text-bad">
            {nameError}
          </p>
        ) : (
          <p className="mt-2 text-[13px] text-muted">Syns överst i rapporten och i länken ni delar.</p>
        )}
      </section>

      <section>
        <p className="micro mb-3">2. Samtalen, högst {AUDIT_MAX_FILES}</p>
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
            void fromFiles([...e.dataTransfer.files])
          }}
          data-dragging={dragging}
          disabled={items.length >= AUDIT_MAX_FILES}
          className="card audit-drop w-full px-6 py-14 text-center disabled:opacity-60"
        >
          <span className="icon-tile mx-auto mb-4">
            <Icon name="upload" size="lg" />
          </span>
          <span className="block text-[17px] tracking-[-0.01em]">Släpp inspelningarna här eller klicka för att välja</span>
          <span className="mt-1 block text-sm text-muted">
            mp3, wav, m4a, mp4, ogg, webm, flac eller aac. Välj alla på en gång, eller lägg till fler efter hand.
          </span>
        </button>
        <input
          ref={input}
          type="file"
          accept="audio/*,video/mp4,.m4a,.flac"
          multiple
          hidden
          onChange={(e) => {
            void fromFiles([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
        {demo && items.length === 0 && (
          <div className="card-quiet mt-3 flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <p className="text-[13.5px] text-muted">
              Exempelläge: inget laddas upp. Stegen simuleras och omgången landar i exempelrevisionen.
            </p>
            <button type="button" className="btn btn-ghost" onClick={() => void fromDemo()}>
              Kör med exempelsamtalen
            </button>
          </div>
        )}
        {notice && <p className="mt-3 text-[13px] text-muted">{notice}</p>}
      </section>

      {items.length > 0 && (
        <section className="card overflow-hidden" aria-live="polite">
          <div className="card-head">
            <h2 className="micro">Filerna</h2>
            <span className="meta tabular-nums">
              {settled} av {items.length} klara{failedCount ? ` · ${failedCount} misslyckades` : ''}
            </span>
          </div>
          <div className="px-6 pb-4">
            <div
              className="audit-progress"
              role="progressbar"
              aria-label="Revisionens framsteg"
              aria-valuemin={0}
              aria-valuemax={items.length}
              aria-valuenow={settled}
            >
              <i style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          </div>
          <ul className="text-[13px]">
            {items.map((item) => (
              <li key={item.key} className="flex items-baseline justify-between gap-4 border-t border-line px-6 py-3">
                <span className="flex min-w-0 items-center gap-3">
                  <i className="audit-step-dot" data-step={item.step} aria-hidden />
                  <span className="truncate">{item.name}</span>
                </span>
                <span
                  className={`shrink-0 ${item.step === 'failed' ? 'text-bad' : item.step === 'done' ? 'text-ok' : 'text-muted'}`}
                >
                  {item.error ?? STEP_LABELS[item.step]}
                  {isBusy(item.step) && '…'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {finished && !running && auditId && (
        <section className="card card-pad card-pad-lg" role="status">
          <p className="micro">Klart</p>
          <h2 className="h-section mt-3">
            {doneCount === 0
              ? 'Inget samtal gick att analysera'
              : `${doneCount === 1 ? 'Ett samtal' : `${doneCount} samtal`} analyserade. Rapporten är klar.`}
          </h2>
          {failedCount > 0 && (
            <p className="mt-2 text-[13.5px] text-muted">
              {failedCount === 1 ? 'En fil' : `${failedCount} filer`} gick inte att analysera och räknas inte med. Ladda upp dem igen
              ovan om ni vill ha med dem.
            </p>
          )}
          {doneCount > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href={`/revision/${auditId}`} className="btn btn-lg btn-primary">
                Öppna rapporten
              </Link>
              <Link href="/revision" className="btn btn-lg btn-ghost">
                Alla revisioner
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
