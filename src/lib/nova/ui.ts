/**
 * Nova i gränssnittet: en lysande orb nere till höger, ⌘J öppnar. Svarar i
 * text och tal, tar emot röst och föreslår åtgärder som knappar. Ren DOM,
 * så att samma kod fungerar i appen och i den statiska förhandsvisningen.
 */
import { answer, briefing, SUGGESTIONS, type NovaAction, type NovaLead, type NovaReply } from './engine'

type Msg = { role: 'user' | 'assistant'; content: string }

/** Orben: en mörk kärna med ljusmoln som rör sig, och en ring av ljusbågar runt. */
const orb = (size = '') =>
  `<span class="nova-orb ${size}" aria-hidden><span class="nova-ring"></span><span class="nova-core"><i></i><i></i><i></i></span></span>`

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text != null) e.textContent = text
  return e
}

/** Förhandsvisningen saknar server: där svarar motorn direkt i webbläsaren. */
const isStatic = () => location.protocol === 'file:' || !!document.querySelector('section[data-route]')

// Möjligheter som livelagret hittat sedan sidan laddades. Nova räknar med dem.
const live: NovaLead[] = []

function localLeads(): NovaLead[] {
  try {
    return [...live, ...JSON.parse(document.getElementById('nova-data')?.textContent ?? '[]')]
  } catch {
    return [...live]
  }
}

const SIGNAL_TYPE: Record<string, string> = { Köpsignal: 'buying_signal', Merförsäljning: 'upsell', 'Missat avslut': 'missed_close' }

async function ask(question: string, history: Msg[]): Promise<NovaReply> {
  // Med nya möjligheter från livelagret svarar Nova här, så att de kommer med.
  if (!isStatic() && !live.length) {
    try {
      const res = await fetch('/api/nova', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, history }),
      })
      if (res.ok) return (await res.json()) as NovaReply
    } catch {
      // Faller tillbaka på svaren i webbläsaren.
    }
  }
  await new Promise((r) => setTimeout(r, 650))
  return question ? answer(question, localLeads()) : briefing(localLeads())
}

function go(callId: string, anchor?: string) {
  const path = `/calls/${callId}`
  if (isStatic()) location.hash = path
  else location.href = anchor ? `${path}#${anchor}` : path
}

function speak(text: string) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'sv-SE'
  u.rate = 1.04
  const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith('sv'))
  if (voice) u.voice = voice
  speechSynthesis.speak(u)
}

export function mountNova() {
  if (document.getElementById('nova')) return () => {}
  const root = el('div')
  root.id = 'nova'
  root.innerHTML = `
    <div data-nova-toast class="nova-toast" hidden></div>
    <section data-nova-panel class="nova-panel" hidden aria-label="Nova">
      <header class="flex items-center gap-3 border-b border-white/10 px-5 py-4">
        ${orb('nova-orb-sm')}
        <div class="flex-1">
          <p class="text-[14px] text-ink">Nova</p>
          <p data-nova-state class="font-mono text-[10px] tracking-[0.12em] text-faint uppercase">Redo</p>
        </div>
        <button data-nova-voice type="button" class="nova-chip" title="Läs upp svaren">Ljud av</button>
        <button data-nova-close type="button" class="nova-chip" aria-label="Stäng">Esc</button>
      </header>
      <div data-nova-log class="nova-log"></div>
      <div data-nova-suggest class="flex flex-wrap gap-1.5 px-5 pb-3"></div>
      <form data-nova-form class="flex items-center gap-2 border-t border-white/10 p-3">
        <button data-nova-mic type="button" class="nova-mic" title="Prata med Nova" aria-label="Prata">
          <span class="wave flex h-4 items-center gap-[2px]">${Array.from({ length: 5 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span>
        </button>
        <input data-nova-input class="nova-input" placeholder="Fråga Nova, eller be henne göra något…" autocomplete="off" />
        <button type="submit" class="btn">Skicka</button>
      </form>
    </section>
    <button data-nova-open type="button" class="nova-launch" aria-label="Öppna Nova (⌘J)">
      ${orb()}
      <span class="nova-launch-label">
        <span class="nova-name">Nova</span>
        <span data-nova-sub class="nova-sub"><i></i><span>Fråga vad som helst</span><kbd>⌘J</kbd></span>
      </span>
    </button>`
  document.body.appendChild(root)

  const $ = <T extends HTMLElement>(s: string) => root.querySelector(s) as T
  const panel = $('[data-nova-panel]')
  const log = $('[data-nova-log]')
  const input = $<HTMLInputElement>('[data-nova-input]')
  const state = $('[data-nova-state]')
  const voiceBtn = $('[data-nova-voice]')
  const toast = $('[data-nova-toast]')
  const history: Msg[] = []
  let voice = false
  let greeted = false

  const scroll = () => log.scrollTo({ top: log.scrollHeight, behavior: 'smooth' })

  const runAction = async (a: NovaAction, btn: HTMLButtonElement) => {
    if (a.kind === 'open') go(a.callId, a.anchor)
    else if (a.kind === 'call') location.href = `tel:${a.tel.replace(/\s/g, '')}`
    else {
      btn.disabled = true
      let ok = false
      if (!isStatic()) {
        const res = await fetch(`/api/calls/${a.callId}/share`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: a.text }),
        }).catch(() => null)
        ok = !!res?.ok
      }
      if (!ok) await navigator.clipboard?.writeText(a.text).catch(() => {})
      btn.textContent = ok ? 'Skickat' : 'Kopierat, klistra in i Slack'
    }
  }

  const bubble = (m: Msg, actions: NovaAction[] = []) => {
    const row = el('div', `nova-msg ${m.role === 'user' ? 'nova-user' : 'nova-ai'}`)
    const p = el('p', '', '')
    row.appendChild(p)
    log.appendChild(row)
    if (m.role === 'user') p.textContent = m.content
    else {
      // Svaret skrivs fram ord för ord.
      const words = m.content.split(' ')
      let i = 0
      const tick = () => {
        p.textContent = words.slice(0, ++i).join(' ')
        scroll()
        if (i < words.length) setTimeout(tick, 22)
        else if (actions.length) {
          const bar = el('div', 'mt-3 flex flex-wrap gap-1.5')
          for (const a of actions) {
            const b = el('button', a.kind === 'open' ? 'btn btn-ghost' : 'btn', a.label) as HTMLButtonElement
            b.type = 'button'
            b.onclick = () => void runAction(a, b)
            bar.appendChild(b)
          }
          row.appendChild(bar)
          scroll()
        }
      }
      tick()
    }
    scroll()
  }

  const thinking = () => {
    const row = el('div', 'nova-msg nova-ai')
    row.innerHTML = '<span class="nova-dots"><i></i><i></i><i></i></span>'
    log.appendChild(row)
    scroll()
    return row
  }

  const send = async (q: string) => {
    q = q.trim()
    if (q) {
      bubble({ role: 'user', content: q })
      history.push({ role: 'user', content: q })
    }
    input.value = ''
    state.textContent = 'Tänker…'
    root.classList.add('nova-busy')
    const wait = thinking()
    const r = await ask(q, history.slice(0, -1))
    wait.remove()
    root.classList.remove('nova-busy')
    state.textContent = 'Redo'
    history.push({ role: 'assistant', content: r.reply })
    bubble({ role: 'assistant', content: r.reply }, r.actions)
    if (voice) speak(r.reply)
  }

  const openPanel = () => {
    panel.hidden = false
    toast.hidden = true
    root.classList.add('nova-open')
    root.classList.remove('nova-alert')
    unseen = 0
    sub.textContent = 'Fråga vad som helst'
    requestAnimationFrame(() => input.focus())
    if (fresh.length) {
      // Berätta först vad som hänt sedan sist, med det senaste överst.
      greeted = true
      const items = [...fresh].reverse()
      fresh = []
      const sum = items.reduce((t, d) => t + (Number(d.value.replace(/\D/g, '')) || 0), 0)
      const text =
        items.length === 1
          ? `Sedan sist: ${items[0].signal.toLowerCase()} hos ${items[0].who}, ${items[0].value}.`
          : `Sedan sist har ${items.length} nya signaler kommit in, värda ${sum.toLocaleString('sv-SE')} kr. Senast ${items[0].signal.toLowerCase()} hos ${items[0].who}, ${items[0].value}.`
      history.push({ role: 'assistant', content: text })
      bubble({ role: 'assistant', content: text }, [])
      if (voice) speak(text)
      setTimeout(() => void send('Hur ser pipelinen ut?'), 900)
    } else if (!greeted) {
      greeted = true
      void send('')
    }
  }
  const closePanel = () => {
    panel.hidden = true
    root.classList.remove('nova-open')
    speechSynthesis?.cancel()
  }

  for (const s of SUGGESTIONS) {
    const b = el('button', 'nova-chip', s)
    b.type = 'button'
    b.onclick = () => void send(s)
    $('[data-nova-suggest]').appendChild(b)
  }

  $('[data-nova-open]').onclick = () => (panel.hidden ? openPanel() : closePanel())
  $('[data-nova-close]').onclick = closePanel
  $<HTMLFormElement>('[data-nova-form]').onsubmit = (e) => {
    e.preventDefault()
    if (input.value.trim()) void send(input.value)
  }
  voiceBtn.onclick = () => {
    voice = !voice
    voiceBtn.textContent = voice ? 'Ljud på' : 'Ljud av'
    if (!voice) speechSynthesis?.cancel()
  }

  // Röst: tal till text på svenska, där webbläsaren stöder det.
  const Recognition = (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike })
  const Rec = Recognition.SpeechRecognition ?? Recognition.webkitSpeechRecognition
  const mic = $<HTMLButtonElement>('[data-nova-mic]')
  if (!Rec) mic.title = 'Röst stöds inte i den här webbläsaren'
  mic.onclick = () => {
    if (!Rec) return
    const rec = new Rec()
    rec.lang = 'sv-SE'
    rec.interimResults = true
    root.classList.add('nova-listening')
    state.textContent = 'Lyssnar…'
    rec.onresult = (e) => {
      const r = e.results[e.results.length - 1]
      input.value = r[0].transcript
      if (r.isFinal) {
        voice = true
        voiceBtn.textContent = 'Ljud på'
        void send(input.value)
      }
    }
    rec.onend = () => {
      root.classList.remove('nova-listening')
      if (state.textContent === 'Lyssnar…') state.textContent = 'Redo'
    }
    rec.start()
  }

  const key = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
      e.preventDefault()
      if (panel.hidden) openPanel()
      else closePanel()
    } else if (e.key === 'Escape' && !panel.hidden) closePanel()
  }
  document.addEventListener('keydown', key)

  // Nova hör av sig själv när livelagret hittar en möjlighet.
  let toastTimer: ReturnType<typeof setTimeout>
  let unseen = 0
  const sub = $('[data-nova-sub] > span')
  let fresh: { who: string; value: string; signal: string }[] = []
  const onOpportunity = (e: Event) => {
    const d = (e as CustomEvent<{ who: string; value: string; signal: string }>).detail
    const [name, company] = d.who.split(', ')
    live.unshift({
      id: `live-${live.length + 1}`,
      customer: name,
      company: company ?? null,
      seller: null,
      value: Number(d.value.replace(/\D/g, '')) || 0,
      score: d.signal === 'Köpsignal' ? 85 : 72,
      signal: SIGNAL_TYPE[d.signal] ?? 'buying_signal',
      quote: null,
      opener: null,
      close: null,
      status: 'new',
      phone: null,
      churn: false,
      created: new Date().toISOString(),
    })
    if (!panel.hidden) {
      bubble({ role: 'assistant', content: `Ny ${d.signal.toLowerCase()} just nu: ${d.who}, ${d.value}.` }, [])
      return
    }
    fresh.push(d)
    toast.innerHTML = ''
    toast.insertAdjacentHTML('beforeend', orb('nova-orb-sm'))
    toast.append(el('p', '', `${d.signal} hos ${d.who}, ${d.value}. Vill du att jag tar fram underlaget?`))
    unseen++
    sub.textContent = `${unseen} ${unseen === 1 ? 'ny signal' : 'nya signaler'}`
    root.classList.add('nova-alert')
    toast.hidden = false
    toast.onclick = () => openPanel()
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => (toast.hidden = true), 6500)
  }
  window.addEventListener('callmine:opportunity', onOpportunity)

  return () => {
    document.removeEventListener('keydown', key)
    window.removeEventListener('callmine:opportunity', onOpportunity)
    root.remove()
  }
}

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void
  onend: () => void
  start: () => void
}
