/**
 * "Stämmer det?": säljarens rätt eller fel på en signal och rättelsen av
 * värdet på leadsidan. Ren DOM utan React, så att samma modul går att bunta in
 * i den statiska förhandsvisningen. Markeringen ritas av servern (se
 * components/calls/feedback.tsx) och styrs med data-attribut. Stilarna ligger i
 * app/styles/feedback.css.
 *
 *   <div data-feedback data-call-id="…" data-kind="signal" data-target='{"index":0,"type":"upsell"}' data-verdict="">
 *     <button data-feedback-verdict="correct">…</button>
 *     <button data-feedback-verdict="wrong">…</button>
 *     <span data-feedback-status></span>
 *   </div>
 *
 *   <div data-feedback data-call-id="…" data-kind="value" data-value="86400">
 *     <button data-feedback-edit>Rätta värdet</button>
 *     <form data-feedback-form hidden><input name="value"> <button>Spara</button> <button type="button" data-feedback-cancel>Avbryt</button></form>
 *     <span data-feedback-note></span>
 *     <span data-feedback-status></span>
 *   </div>
 *
 * I statiskt läge (file:, data-static på <html> eller data-feedback-static på
 * en förälder) visas valet utan att något skickas.
 */

const ROOT = '[data-feedback]'
const STATUS_MS = 2400

type Verdict = 'correct' | 'wrong'

export interface FeedbackOptions {
  /** Skicka aldrig, visa bara valet. Annars avgörs det av sidan, se isStatic. */
  static?: boolean
}

const money = (n: number) => `${Math.round(n).toLocaleString('sv-SE')} kr`

function isStatic(el: HTMLElement, opts: FeedbackOptions) {
  return (
    opts.static === true ||
    location.protocol === 'file:' ||
    document.documentElement.hasAttribute('data-static') ||
    el.closest('[data-feedback-static]') !== null
  )
}

function target(el: HTMLElement): Record<string, unknown> {
  try {
    const t = JSON.parse(el.dataset.target || '{}')
    return t && typeof t === 'object' ? t : {}
  } catch {
    return {}
  }
}

/** "86 400 kr", "86400" och "86 400,50" blir 86400. Tomt eller ogiltigt blir null. */
export function parseKronor(input: string): number | null {
  const whole = input.replace(/[\s  ]|kr|sek|:-/gi, '').split(/[,.](?=\d{1,2}$)/)[0].replace(/[.,]/g, '')
  if (!/^\d{1,10}$/.test(whole)) return null
  return Number(whole)
}

const timers = new WeakMap<HTMLElement, number>()

function status(el: HTMLElement, text: string, tone: 'ok' | 'bad' = 'ok') {
  const out = el.querySelector<HTMLElement>('[data-feedback-status]')
  if (!out) return
  out.textContent = text
  out.dataset.tone = tone
  window.clearTimeout(timers.get(out))
  if (tone === 'ok') timers.set(out, window.setTimeout(() => (out.textContent = ''), STATUS_MS))
}

function showVerdict(el: HTMLElement, verdict: Verdict | '') {
  el.dataset.verdict = verdict
  for (const b of el.querySelectorAll<HTMLButtonElement>('[data-feedback-verdict]')) {
    b.setAttribute('aria-pressed', String(b.dataset.feedbackVerdict === verdict))
  }
}

async function post(el: HTMLElement, body: Record<string, unknown>) {
  const endpoint = el.dataset.endpoint || `/api/calls/${encodeURIComponent(el.dataset.callId ?? '')}/feedback`
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: el.dataset.kind, target: target(el), ...body }),
    })
    return res.ok
  } catch {
    return false
  }
}

async function choose(el: HTMLElement, verdict: Verdict, opts: FeedbackOptions) {
  const previous = (el.dataset.verdict ?? '') as Verdict | ''
  if (previous === verdict || el.dataset.busy) return
  showVerdict(el, verdict)
  if (isStatic(el, opts)) return
  el.dataset.busy = 'true'
  const ok = await post(el, { verdict, correction: null })
  delete el.dataset.busy
  if (ok) {
    status(el, 'Tack')
  } else {
    showVerdict(el, previous)
    status(el, 'Kunde inte spara', 'bad')
  }
}

function openForm(el: HTMLElement, open: boolean) {
  const form = el.querySelector<HTMLFormElement>('[data-feedback-form]')
  const edit = el.querySelector<HTMLElement>('[data-feedback-edit]')
  if (!form) return
  form.hidden = !open
  if (edit) edit.hidden = open
  if (open) {
    const input = form.querySelector<HTMLInputElement>('input[name="value"]')
    if (input) {
      if (!input.value) input.value = el.dataset.corrected || el.dataset.value || ''
      input.focus()
      input.select()
    }
  } else {
    edit?.focus()
  }
}

async function correctValue(el: HTMLElement, form: HTMLFormElement, opts: FeedbackOptions) {
  const input = form.querySelector<HTMLInputElement>('input[name="value"]')
  const value = parseKronor(input?.value ?? '')
  if (value == null) {
    status(el, 'Skriv beloppet i kronor', 'bad')
    input?.focus()
    return
  }
  const note = el.querySelector<HTMLElement>('[data-feedback-note]')
  const before = { corrected: el.dataset.corrected, note: note?.textContent ?? '' }
  el.dataset.corrected = String(value)
  if (note) note.textContent = `Rättat till ${money(value)}`
  openForm(el, false)
  if (isStatic(el, opts)) return
  el.dataset.busy = 'true'
  const ok = await post(el, { verdict: 'wrong', correction: { value_sek: value } })
  delete el.dataset.busy
  if (ok) {
    status(el, 'Tack')
  } else {
    if (before.corrected === undefined) delete el.dataset.corrected
    else el.dataset.corrected = before.corrected
    if (note) note.textContent = before.note
    status(el, 'Kunde inte spara', 'bad')
  }
}

/**
 * Lyssnar på alla [data-feedback] i dokumentet, även sådana som läggs till
 * senare. Returnerar en funktion som slutar lyssna.
 */
export function mountFeedback(opts: FeedbackOptions = {}) {
  const onClick = (e: MouseEvent) => {
    const t = e.target
    if (!(t instanceof Element)) return
    const el = t.closest<HTMLElement>(ROOT)
    if (!el) return
    const verdict = t.closest<HTMLElement>('[data-feedback-verdict]')
    if (verdict) {
      e.preventDefault()
      void choose(el, verdict.dataset.feedbackVerdict as Verdict, opts)
    } else if (t.closest('[data-feedback-edit]')) {
      e.preventDefault()
      openForm(el, true)
    } else if (t.closest('[data-feedback-cancel]')) {
      e.preventDefault()
      openForm(el, false)
    }
  }
  const onSubmit = (e: SubmitEvent) => {
    const form = e.target
    if (!(form instanceof HTMLFormElement) || !form.matches('[data-feedback-form]')) return
    const el = form.closest<HTMLElement>(ROOT)
    if (!el) return
    e.preventDefault()
    void correctValue(el, form, opts)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !(e.target instanceof Element)) return
    const form = e.target.closest<HTMLFormElement>('[data-feedback-form]')
    const el = form?.closest<HTMLElement>(ROOT)
    if (el) openForm(el, false)
  }
  document.addEventListener('click', onClick)
  document.addEventListener('submit', onSubmit)
  document.addEventListener('keydown', onKey)
  return () => {
    document.removeEventListener('click', onClick)
    document.removeEventListener('submit', onSubmit)
    document.removeEventListener('keydown', onKey)
  }
}
