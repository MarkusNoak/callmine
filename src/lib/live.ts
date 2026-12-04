/**
 * Livelagret i exempelläget: simulerar att samtal strömmar in, analyseras och
 * ibland blir möjligheter. Det uppdaterar sidans tal direkt i DOM:en så att
 * samma kod fungerar i appen och i den statiska förhandsvisningen.
 *
 * I riktigt läge används inte det här: där läses sidan om med jämna
 * mellanrum och talen rullar till de nya värdena från databasen.
 */

import { undo } from './undo'

const DIGITS = '01234567890123456789'

const fmt = (n: number, format: string | undefined) =>
  format === 'money' ? `${Math.round(n).toLocaleString('sv-SE')} kr` : Math.round(n).toLocaleString('sv-SE')

/**
 * Skriver om ett räkneverk till en ny text. Siffrorna rullar framåt på sin
 * plats, även förbi 9, och nya siffror till vänster glider in.
 */
export function setOdometer(el: HTMLElement, text: string) {
  const before = Number((el.getAttribute('aria-label') ?? '').replace(/\D/g, '')) || 0
  const up = (Number(text.replace(/\D/g, '')) || 0) >= before
  const chars = [...text]
  const existing = new Map<number, HTMLElement>()
  for (const child of Array.from(el.children) as HTMLElement[]) {
    // Kolumner från React saknar data-pos; räkna då platsen från höger.
    const pos = Number(child.dataset.pos) || el.children.length - Array.from(el.children).indexOf(child)
    existing.set(pos, child)
  }
  const next: HTMLElement[] = []
  chars.forEach((ch, i) => {
    const pos = chars.length - i
    const isDigit = /\d/.test(ch)
    let node = existing.get(pos)
    if (node && node.classList.contains('roll') !== isDigit) node = undefined
    if (!node) {
      node = document.createElement('span')
      node.setAttribute('aria-hidden', 'true')
      if (isDigit) {
        node.className = 'roll enter'
        const strip = document.createElement('span')
        strip.style.setProperty('--d', ch)
        for (const d of DIGITS) {
          const cell = document.createElement('i')
          cell.textContent = d
          strip.appendChild(cell)
        }
        node.appendChild(strip)
      } else {
        node.className = 'whitespace-pre'
      }
    } else if (isDigit) {
      const strip = node.firstElementChild as HTMLElement
      strip.style.animation = 'none'
      const cur = Number(strip.style.getPropertyValue('--d') || getComputedStyle(strip).getPropertyValue('--d')) % 10
      const target = Number(ch)
      if (target !== cur) {
        const pos2 = up && target < cur ? target + 10 : target
        strip.classList.remove('snap')
        strip.style.setProperty('--d', String(pos2))
        if (pos2 >= 10) {
          strip.addEventListener(
            'transitionend',
            () => {
              strip.classList.add('snap')
              strip.style.setProperty('--d', String(target))
              requestAnimationFrame(() => requestAnimationFrame(() => strip.classList.remove('snap')))
            },
            { once: true },
          )
        }
      }
    }
    node.dataset.pos = String(pos)
    if (!isDigit) node.textContent = ch
    next.push(node)
  })
  el.replaceChildren(...next)
  el.setAttribute('aria-label', text)
}

function bump(key: string, delta: number) {
  document.querySelectorAll<HTMLElement>(`[data-live="${key}"]`).forEach((el) => {
    const value = Number(el.dataset.value ?? 0) + delta
    el.dataset.value = String(value)
    setOdometer(el, fmt(value, el.dataset.format))
    el.classList.remove('flash')
    void el.offsetWidth
    el.classList.add('flash')
  })
}

const PEOPLE = ['Maria Ek', 'Jonas Berg', 'Sofia Lind', 'Karl Holm', 'Emma Stål', 'Erik Nord', 'Lena Sjö', 'Anders Vik', 'Nora Falk']
const COMPANIES = [
  'Ekberg Fastigheter',
  'Brovik El',
  'Vreta Logistik',
  'Solhaga Tandvård',
  'Lindå Måleri',
  'Kvarnholm Data',
  'Stensö Redovisning',
  'Hagby Transport',
  'Fjällgrund VVS',
  'Norrvik Bygg',
]
const SIGNALS = [
  { label: 'Köpsignal', color: 'var(--color-buy)', score: [78, 92] },
  { label: 'Merförsäljning', color: 'var(--color-up)', score: [66, 85] },
  { label: 'Missat avslut', color: 'var(--color-miss)', score: [60, 80] },
]
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
const between = (a: number, b: number) => a + Math.random() * (b - a)
const clock = () => new Date().toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Stockholm' })

function tickerItem(parts: { at: string; who: string; what: string; whatColor?: string; value?: string }) {
  const item = document.createElement('span')
  item.className = 'slide-in flex items-center gap-3 rounded-full pr-10'
  const add = (text: string, cls: string, color?: string) => {
    const s = document.createElement('span')
    s.className = cls
    s.textContent = text
    if (color) s.style.color = color
    item.appendChild(s)
  }
  add(parts.at, 'text-faint')
  add(parts.who, 'text-ink')
  add(parts.what, 'text-muted', parts.whatColor)
  if (parts.value) add(parts.value, 'text-ok')
  add('/', 'text-faint')
  return item
}

function pushTicker(parts: Parameters<typeof tickerItem>[0]) {
  document.querySelectorAll<HTMLElement>('[data-live-ticker]').forEach((half, i) => {
    const item = tickerItem(parts)
    if (i > 0) item.setAttribute('aria-hidden', 'true')
    half.prepend(item)
    while (half.children.length > 14) half.lastElementChild?.remove()
  })
}

function floatUp(text: string) {
  document.querySelectorAll<HTMLElement>('[data-live-float]').forEach((box) => {
    const tag = document.createElement('span')
    tag.className = 'float-up absolute top-0 left-0 rounded-full bg-gold-soft px-3 py-1 font-mono text-[12px] whitespace-nowrap text-paper shadow-[0_0_24px_rgb(233_216_166/.6)]'
    tag.textContent = text
    box.appendChild(tag)
    setTimeout(() => tag.remove(), 2800)
  })
}

function addBlip(score: number) {
  document.querySelectorAll<HTMLElement>('[data-live-blips]').forEach((box) => {
    const angle = Math.random() * Math.PI * 2
    const r = 16 + (1 - score / 100) * 70
    const dot = document.createElement('span')
    dot.className = 'blip-in absolute block size-2.5 rounded-full bg-gold-soft shadow-[0_0_14px_3px_rgb(233_216_166/.7)]'
    dot.style.left = `${50 + Math.cos(angle) * r * 0.48}%`
    dot.style.top = `${50 + Math.sin(angle) * r * 0.48}%`
    dot.style.transform = 'translate(-50%, -50%)'
    const ring = document.createElement('span')
    ring.className = 'ping-ring absolute inset-[-6px] rounded-full border border-gold/60'
    dot.appendChild(ring)
    box.appendChild(dot)
    while (box.children.length > 6) box.firstElementChild?.remove()
  })
}

/** En ny stjärna i pipelinekartan, i den största luckan mellan de som redan finns. */
function addStar(score: number, value: number, color: string, label: string) {
  document.querySelectorAll<HTMLElement>('[data-live-stars]').forEach((map) => {
    const taken = Array.from(map.querySelectorAll<HTMLElement>('.star')).map((st) => {
      const x = parseFloat(st.style.left) - 50
      const y = parseFloat(st.style.top) - 50
      return (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2)
    })
    const top = Math.PI * 1.5
    const candidates = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2).filter(
      (a) => Math.abs(((a - top + Math.PI * 3) % (Math.PI * 2)) - Math.PI) > 0.65,
    )
    const gap = (a: number) => Math.min(...taken.map((t) => Math.abs(((a - t + Math.PI * 3) % (Math.PI * 2)) - Math.PI)), Math.PI)
    const angle = candidates.sort((x, y) => gap(y) - gap(x))[0] ?? Math.random() * Math.PI * 2
    const dist = Math.min(0.92, 0.22 + (1 - score / 100) * 0.85)
    const x = 50 + Math.cos(angle) * dist * 46
    const star = document.createElement('span')
    star.className = 'star star-new absolute'
    star.style.left = `${x}%`
    star.style.top = `${50 + Math.sin(angle) * dist * 46}%`
    star.style.setProperty('--c', color)
    star.style.setProperty('--g', String(0.4 + (score / 100) * 0.6))
    star.style.setProperty('--h', `${18 + Math.sqrt(Math.min(value, 220000) / 220000) * 40}px`)
    star.innerHTML = `<i class="star-halo"></i><i class="star-dot"></i><span class="star-label ${x > 50 ? 'star-label-r' : 'star-label-l'}"><span class="block text-[12px] text-ink/90"></span><span class="block font-mono text-[10px] text-muted"></span></span>`
    const [name, meta] = star.querySelectorAll<HTMLElement>('.star-label > span')
    name.textContent = label
    meta.textContent = `${fmt(value, 'money')} · Ny`
    map.appendChild(star)
    // Kartan ska gå att läsa: de äldsta nya stjärnorna försvinner när det blir trångt.
    const added = map.querySelectorAll('.star-new')
    if (added.length > 3) added[0].remove()
  })
}

/** Lägger en ny rad överst i agenternas logg genom att kopiera en befintlig rad för samma agent. */
function pushAgentRun(agentName: string, summary: string) {
  document.querySelectorAll<HTMLElement>('[data-live-feed]').forEach((list) => {
    const template = Array.from(list.children).find(
      (li) => li.querySelector('[data-agent-name]')?.textContent === agentName,
    ) as HTMLElement | undefined
    if (!template) return
    const li = template.cloneNode(true) as HTMLElement
    li.classList.add('slide-in')
    const time = li.querySelector('[data-agent-time]')
    if (time) time.textContent = clock()
    const text = li.querySelector('[data-agent-summary]')
    if (text) text.textContent = summary
    list.prepend(li)
    while (list.children.length > 6) list.lastElementChild?.remove()
  })
}

function bumpSeller(value: number) {
  const rows = Array.from(document.querySelectorAll<HTMLElement>('[data-live-seller]'))
  if (!rows.length) return
  const row = pick(rows)
  const money = row.querySelector<HTMLElement>('[data-live-seller-value]')
  const count = row.querySelector<HTMLElement>('[data-live-seller-count]')
  if (money) {
    const v = Number(money.dataset.value ?? 0) + value
    money.dataset.value = String(v)
    setOdometer(money, fmt(v, 'money'))
  }
  if (count) count.textContent = `${Number(count.textContent?.split(' ')[0] ?? 0) + 1} leads`
  const values = rows.map((r) => Number(r.querySelector<HTMLElement>('[data-live-seller-value]')?.dataset.value ?? 0))
  const max = Math.max(...values, 1)
  rows.forEach((r, i) => {
    const bar = r.querySelector<HTMLElement>('[data-live-seller-bar]')
    if (bar) bar.style.width = `${(values[i] / max) * 100}%`
  })
}

/** Startar flödet. Returnerar en funktion som stoppar det. */
export function startDemoFeed() {
  let stopped = false
  let timer: ReturnType<typeof setTimeout>
  let n = 0

  const step = () => {
    if (stopped) return
    n++
    bump('analyzed', 1)
    const who = `${pick(PEOPLE)}, ${pick(COMPANIES)}`
    // Ungefär vart fjärde samtal är en möjlighet; de första kommer snabbt.
    if (n % 4 === 2 || Math.random() < 0.12) {
      const s = pick(SIGNALS)
      const score = Math.round(between(s.score[0], s.score[1]))
      const value = Math.round(between(18, 140)) * 1000
      bump('found', value)
      bump('opps', 1)
      bump('pipeline', value)
      bump('weighted', Math.round((value * score) / 100))
      bump('toCall', 1)
      floatUp(`+${fmt(value, 'money')}`)
      document.querySelectorAll<HTMLElement>('[data-listen]').forEach((el) => {
        el.classList.remove('hit')
        void el.offsetWidth
        el.classList.add('hit')
        setTimeout(() => el.classList.remove('hit'), 1200)
      })
      addBlip(score)
      addStar(score, value, s.color, who.split(', ')[1])
      bumpSeller(value)
      pushTicker({ at: clock(), who, what: s.label, whatColor: s.color, value: `+${fmt(value, 'money')}` })
      window.dispatchEvent(new CustomEvent('callmine:opportunity', { detail: { who, value: fmt(value, 'money'), signal: s.label } }))
      const company = who.split(', ')[1]
      setTimeout(() => pushAgentRun('CRM-agent', `Loggade samtalet i HubSpot och skapade affären ${company}, ${fmt(value, 'money')}.`), 900)
      setTimeout(() => pushAgentRun('Ping i Slack', `Pingade säljaren i Slack om ${who}.`), 1700)
      // Var tredje möjlighet låter en automation agera, med tid att ångra.
      if (n % 3 === 2) setTimeout(() => undo(`Offertutkast till ${company} skickas till säljaren`), 3200)
    } else {
      pushTicker({ at: clock(), who, what: 'Inget lead' })
    }
    timer = setTimeout(step, between(1800, 3400))
  }
  timer = setTimeout(step, 2200)
  return () => {
    stopped = true
    clearTimeout(timer)
  }
}
