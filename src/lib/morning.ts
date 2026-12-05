/**
 * Morgonvyn: första gången appen öppnas en ny dag visas vad som hänt sedan
 * i går och de tre samtal som är värda mest i dag. Kan läsas upp. Ren DOM,
 * så att den fungerar i appen och i förhandsvisningen.
 */
import type { NovaLead } from './nova/engine'
import { setOdometer } from './live'

const KEY = 'callmine:morning'
const SIGNAL: Record<string, string> = {
  buying_signal: 'Köpsignal',
  missed_close: 'Missat avslut',
  upsell: 'Merförsäljning',
  cross_sell: 'Korsförsäljning',
  churn_risk: 'Kan lämna',
}
// Lagringen kan saknas, till exempel i en inbäddad förhandsvisning.
const seen = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}
const remember = () => {
  try {
    localStorage.setItem(KEY, today())
  } catch {
    // Då visas vyn igen nästa gång, vilket är okej.
  }
}
const money = (n: number) => `${Math.round(n).toLocaleString('sv-SE')} kr`
const isStatic = () => location.protocol === 'file:' || !!document.querySelector('section[data-route]')
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' })

function greeting() {
  const h = Number(new Date().toLocaleString('sv-SE', { hour: '2-digit', hour12: false, timeZone: 'Europe/Stockholm' }))
  return h < 10 ? 'God morgon' : h < 17 ? 'Hej igen' : 'God kväll'
}

async function leads(): Promise<NovaLead[]> {
  if (!isStatic()) {
    try {
      const res = await fetch('/api/morning')
      if (res.ok) return ((await res.json()) as { leads: NovaLead[] }).leads
    } catch {
      // Faller tillbaka på det som finns i sidan.
    }
  }
  try {
    return JSON.parse(document.getElementById('nova-data')?.textContent ?? '[]')
  } catch {
    return []
  }
}

function speak(text: string) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'sv-SE'
  u.rate = 1.02
  const voice = speechSynthesis.getVoices().find((v) => v.lang.startsWith('sv'))
  if (voice) u.voice = voice
  speechSynthesis.speak(u)
}

function go(id: string) {
  if (isStatic()) location.hash = `/calls/${id}`
  else location.href = `/calls/${id}`
}

export async function openMorning() {
  if (document.getElementById('morning')) return
  const all = (await leads()).filter((l) => l.status === 'new' || l.status === 'contacted')
  if (!all.length) return
  const since = Date.now() - 18 * 3600 * 1000
  const fresh = all.filter((l) => new Date(l.created).getTime() >= since)
  const found = (fresh.length ? fresh : all).reduce((s, l) => s + l.value, 0)
  const top = [...all].sort((a, b) => b.value * b.score - a.value * a.score).slice(0, 3)
  const n = fresh.length || all.length

  const root = document.createElement('div')
  root.id = 'morning'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-label', 'Morgonvy')
  root.innerHTML = `
    <div class="mo-sky" aria-hidden><i></i><i></i><i></i></div>
    <div class="mo-inner">
      <p class="mo-eyebrow mo-step" style="--i:0"><span class="mo-orb"></span><span class="mo-date"></span></p>
      <h1 class="mo-title mo-step" style="--i:1"></h1>
      <p class="mo-lede mo-step" style="--i:2"></p>
      <div class="mo-sum mo-step" style="--i:3"><span class="mo-num inline-flex leading-none tabular-nums" aria-label="0 kr">0 kr</span></div>
      <p class="mo-sub mo-step" style="--i:4">Ring de här tre först:</p>
      <ol class="mo-list"></ol>
      <div class="mo-actions mo-step" style="--i:8">
        <button type="button" class="mo-go">Sätt igång</button>
        <button type="button" class="mo-read"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/></svg>Läs upp</button>
      </div>
    </div>`
  root.querySelector('.mo-date')!.textContent = new Date().toLocaleDateString('sv-SE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Europe/Stockholm',
  })
  root.querySelector('.mo-title')!.textContent = `${greeting()}.`
  root.querySelector('.mo-lede')!.textContent = fresh.length
    ? `Medan du var borta hittade Callmine ${n} ${n === 1 ? 'affär' : 'affärer'} värda`
    : `${n} ${n === 1 ? 'affär väntar' : 'affärer väntar'} på dig, värda`

  const list = root.querySelector('.mo-list')!
  top.forEach((l, i) => {
    const li = document.createElement('li')
    li.className = 'mo-lead mo-step'
    li.style.setProperty('--i', String(5 + i))
    li.innerHTML = `<span class="mo-rank font-mono"></span><span class="mo-who"><b></b><small></small></span><span class="mo-val"></span><button type="button" class="mo-open">Öppna</button>`
    li.querySelector('.mo-rank')!.textContent = String(i + 1).padStart(2, '0')
    li.querySelector('b')!.textContent = l.customer
    li.querySelector('small')!.textContent = [SIGNAL[l.signal ?? ''] ?? 'Lead', `${l.score} % chans`, l.seller].filter(Boolean).join(' · ')
    li.querySelector('.mo-val')!.textContent = money(l.value)
    li.querySelector('.mo-open')!.addEventListener('click', () => {
      close()
      go(l.id)
    })
    list.appendChild(li)
  })

  const close = () => {
    remember()
    speechSynthesis?.cancel()
    root.classList.add('mo-out')
    document.removeEventListener('keydown', onKey)
    setTimeout(() => root.remove(), 600)
  }
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
  document.addEventListener('keydown', onKey)
  root.querySelector('.mo-go')!.addEventListener('click', close)
  root.querySelector('.mo-read')!.addEventListener('click', () => {
    const names = top.map((l, i) => `${i + 1}: ${l.customer}, ${money(l.value)}`).join('. ')
    speak(`${greeting()}. ${root.querySelector('.mo-lede')!.textContent} ${money(found)}. Ring de här först. ${names}.`)
  })

  document.body.appendChild(root)
  ;(root.querySelector('.mo-go') as HTMLButtonElement).focus()
  const num = root.querySelector<HTMLElement>('.mo-num')!
  // Talet rullar upp i några steg, som att Callmine räknar ihop natten.
  const steps = 6
  for (let k = 1; k <= steps; k++) {
    setTimeout(() => setOdometer(num, money((found * k) / steps)), 700 + k * 170)
  }
}

/** Visar morgonvyn en gång per dag på översikten, och när någon ber om den. */
export function mountMorning() {
  const onClick = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-morning-open]')) openMorning()
  }
  document.addEventListener('click', onClick)
  const onHome = () => (isStatic() ? (location.hash.slice(1) || '/') === '/' : location.pathname === '/')
  if (onHome() && seen() !== today()) setTimeout(openMorning, 500)
  return () => document.removeEventListener('click', onClick)
}
