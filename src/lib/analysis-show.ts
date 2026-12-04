/**
 * Analysen som en show: transkriptet skrivs fram replik för replik, signalerna
 * tänds när de hittas, chansen till affär och det uppskattade värdet byggs upp
 * live, och till sist kommer knappen till leadet.
 *
 * Ren DOM, så att samma modul fungerar i appen och i den statiska
 * förhandsvisningen. Markupen renderas av components/calls/analysis-show.tsx,
 * exempelsamtalet ligger som JSON i <script type="application/json" data-show-demo>.
 *
 * Ärlighet: exemplet är alltid märkt som exempel. Ett riktigt resultat spelas
 * bara upp med data från den färdiga analysen.
 */

export const SHOW_ID = 'analysis-show'

export interface ShowTurn {
  seller: boolean
  start: number
  end: number
  text: string
  /** Repliker som hoppats över i ett långt samtal. */
  gap?: boolean
}

export interface ShowSignal {
  type: string
  /** Sekunder in i samtalet. */
  t: number
  /** Chansen till affär efter signalen, i procent. */
  v: number
  delta: number
  quote: string
}

export interface ShowData {
  kind: 'example' | 'real'
  /** Samtalets id, för länken till leadet. Null när det inte finns något att öppna. */
  id: string | null
  isLead: boolean
  title: string
  duration: number
  base: number
  score: number
  value: number
  turns: ShowTurn[]
  signals: ShowSignal[]
  opener: string | null
}

export interface AnalysisShow {
  /** Spelar exempelsamtalet en gång. */
  demo(): void
  /** Spelar exemplet om och om igen, tydligt märkt, medan ett riktigt samtal analyseras. */
  wait(fileName: string): void
  /** Spelar ett riktigt resultat. */
  play(data: ShowData, fileName?: string): void
  /** Döljer showen och stoppar uppspelningen. */
  close(): void
  readonly state: 'idle' | 'example' | 'waiting' | 'real'
}

const LABEL: Record<string, string> = {
  buying_signal: 'Köpsignal',
  upsell: 'Merförsäljning',
  cross_sell: 'Korsförsäljning',
  missed_close: 'Missat avslut',
  churn_risk: 'Churnrisk',
}
const COLOR: Record<string, string> = {
  buying_signal: 'var(--color-buy)',
  upsell: 'var(--color-up)',
  cross_sell: 'var(--color-up)',
  missed_close: 'var(--color-miss)',
  churn_risk: 'var(--color-churn)',
}
// Hur mycket varje signal bidrar till värdet medan det räknas upp. Churnrisk bygger inget värde.
const VALUE_WEIGHT: Record<string, number> = { buying_signal: 3, upsell: 2, cross_sell: 2, missed_close: 1, churn_risk: 0 }

const W = 1000
const H = 200
const PAD = 14
const CPS = 62 // tecken per sekund när repliken skrivs fram
const MAX_MS = 30000 // ett långt samtal spelas ändå upp på högst en halv minut
const LOOP_PAUSE = 4000

const money = (n: number) => `${Math.round(n).toLocaleString('sv-SE')} kr`
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const ease = (p: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 3)
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const isStatic = () => location.protocol === 'file:' || !!document.querySelector('section[data-route]')
const callHref = (id: string) => (isStatic() ? `#/calls/${id}` : `/calls/${id}`)

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) {
  const n = document.createElement(tag)
  n.className = cls
  if (text !== undefined) n.textContent = text
  return n
}

interface Line {
  turn: ShowTurn
  li: HTMLElement
  body: HTMLElement
  at: number
  dur: number
  hits: number[]
  shown: number
}

interface Plan {
  lines: Line[]
  fire: number[]
  valueFrom: number[]
  valueTo: number[]
  total: number
}

/** Räknar ut när varje replik skrivs och när varje signal tänds. */
function plan(data: ShowData, lines: Line[]): Plan {
  const real = lines.filter((l) => !l.turn.gap)
  // Varje signal hör till den replik som pågick, eller senast började, när den sades.
  data.signals.forEach((s, i) => {
    let hit = real[0]
    for (const l of real) if (l.turn.start <= s.t) hit = l
    hit?.hits.push(i)
  })
  let at = 600
  for (const l of lines) {
    if (l.turn.gap) {
      at += 250
      l.at = at
      l.dur = 0
      at += 350
      continue
    }
    l.at = at
    l.dur = Math.max(300, Math.min(1500, (l.turn.text.length / CPS) * 1000))
    at += l.dur
    if (l.hits.length) at += 900
    at += 220
  }
  at += 500
  const scale = at > MAX_MS ? MAX_MS / at : 1
  for (const l of lines) {
    l.at *= scale
    l.dur *= scale
  }
  const fire = data.signals.map(() => Infinity)
  for (const l of lines) for (const i of l.hits) fire[i] = l.at + l.dur
  const total = at * scale + 1400
  // Värdet räknas upp i takt med signalerna och landar exakt på analysens belopp.
  const weights = data.signals.map((s) => VALUE_WEIGHT[s.type] ?? 1)
  const sum = weights.reduce((a, b) => a + b, 0)
  let cum = 0
  const valueFrom: number[] = []
  const valueTo: number[] = []
  weights.forEach((w) => {
    valueFrom.push(sum ? cum / sum : 0)
    cum += w
    valueTo.push(sum ? cum / sum : 0)
  })
  return { lines, fire, valueFrom, valueTo, total }
}

function curve(data: ShowData, reached: ShowSignal[], tNow: number) {
  const x = (s: number) => (Math.min(s, data.duration) / data.duration) * W
  const y = (v: number) => PAD + (1 - v / 100) * (H - PAD * 2)
  let d = `M0 ${y(data.base)}`
  let prev = { x: 0, v: data.base }
  for (const p of reached) {
    const px = x(p.t)
    const rise = Math.min(40, Math.max(14, (px - prev.x) * 0.5))
    d += ` L${Math.max(prev.x, px - rise)} ${y(prev.v)} C ${px - rise / 3} ${y(prev.v)}, ${px - rise / 3} ${y(p.v)}, ${px} ${y(p.v)}`
    prev = { x: px, v: p.v }
  }
  const end = Math.max(prev.x, x(tNow))
  d += ` L${end} ${y(prev.v)}`
  return { d, area: `${d} L${end} ${H} L0 ${H} Z`, x, y }
}

const controllers = new WeakMap<HTMLElement, AnalysisShow>()

function bind(box: HTMLElement): AnalysisShow {
  const known = controllers.get(box)
  if (known) return known
  box.dataset.bound = '1'
  const $ = <T extends Element = HTMLElement>(s: string) => box.querySelector<T>(s)
  const list = $('[data-show-lines]')!
  const dots = $('[data-show-dots]')!
  const chips = $('[data-show-signals]')!
  const ticks = [...box.querySelectorAll<SVGElement>('[data-show-tick]')]

  let state: AnalysisShow['state'] = 'idle'
  let raf = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let current: { data: ShowData; plan: Plan; dots: HTMLElement[]; chips: HTMLElement[] } | null = null
  let loop = false
  let lastScore = -1

  const demoData = (): ShowData | null => {
    try {
      return JSON.parse($('script[data-show-demo]')?.textContent ?? 'null') as ShowData | null
    } catch {
      return null
    }
  }

  const stop = () => {
    cancelAnimationFrame(raf)
    clearTimeout(timer)
  }

  const setText = (sel: string, text: string) => {
    const n = $(sel)
    if (n && n.textContent !== text) n.textContent = text
  }

  function build(data: ShowData) {
    list.replaceChildren()
    dots.replaceChildren()
    chips.replaceChildren()
    lastScore = -1
    const lines: Line[] = data.turns.map((turn) => {
      if (turn.gap) {
        const li = el('li', 'show-gap', '…')
        list.append(li)
        li.hidden = true
        return { turn, li, body: li, at: 0, dur: 0, hits: [], shown: 1 }
      }
      const li = el('li', `show-line ${turn.seller ? 'is-seller' : 'is-customer'}`)
      const bubble = el('div', 'show-bubble')
      const who = el('span', 'show-who', `${turn.seller ? 'Säljare' : 'Kund'} · ${mmss(turn.start)}`)
      const body = el('span', 'show-text')
      bubble.append(who, body)
      li.append(bubble)
      li.hidden = true
      list.append(li)
      return { turn, li, body, at: 0, dur: 0, hits: [], shown: -1 }
    })
    const p = plan(data, lines)
    // Märk replikerna som bär en signal; märkningen visas när signalen tänds.
    for (const l of lines) {
      if (!l.hits.length) continue
      const s = data.signals[l.hits[0]]
      l.li.style.setProperty('--c', COLOR[s.type] ?? 'var(--color-gold-soft)')
      const tags = el('span', 'show-found')
      for (const i of l.hits) {
        const t = el('span', 'show-found-tag', `${LABEL[data.signals[i].type] ?? data.signals[i].type} hittad`)
        t.style.color = COLOR[data.signals[i].type] ?? ''
        tags.append(t)
      }
      l.li.firstElementChild!.append(tags)
    }
    const { x, y } = curve(data, [], 0)
    const dotEls = data.signals.map((s, i) => {
      const d = el('span', 'show-dot', String(i + 1))
      d.style.left = `${(x(s.t) / W) * 100}%`
      d.style.top = `${(y(s.v) / H) * 100}%`
      d.style.setProperty('--c', COLOR[s.type] ?? 'var(--color-gold-soft)')
      d.title = `${LABEL[s.type] ?? s.type} vid ${mmss(s.t)}`
      d.hidden = true
      dots.append(d)
      return d
    })
    const chipEls = data.signals.map((s) => {
      const li = el('li', 'show-chip')
      li.style.setProperty('--c', COLOR[s.type] ?? '')
      const head = el('span', 'show-chip-head')
      head.append(el('span', 'show-chip-label', LABEL[s.type] ?? s.type))
      if (s.delta) head.append(el('span', s.delta > 0 ? 'show-up' : 'show-down', ` ${s.delta > 0 ? '+' : '−'}${Math.abs(s.delta)}`))
      head.append(el('span', 'show-chip-to', ` → ${s.v} %`))
      li.append(head, el('span', 'show-chip-quote', `”${s.quote}”`))
      li.hidden = true
      chips.append(li)
      return li
    })
    current = { data, plan: p, dots: dotEls, chips: chipEls }

    // Slutet: knappen till leadet, eller till uppladdningen när exemplet inte har något att öppna.
    const cta = $<HTMLAnchorElement>('[data-show-cta]')
    if (cta) {
      cta.href = data.id ? callHref(data.id) : '#ladda-upp'
      const label = cta.querySelector('[data-show-cta-label]') ?? cta
      label.textContent = data.id ? (data.isLead ? 'Öppna leadet' : 'Öppna samtalet') : 'Ladda upp ett eget samtal'
    }
    const n = data.signals.length
    setText(
      '[data-show-summary]',
      data.kind === 'example'
        ? `Exemplet: ${n} ${n === 1 ? 'signal' : 'signaler'}, ${data.score} % chans till affär${data.value ? ` och ${money(data.value)} i uppskattat värde` : ''}.`
        : n
          ? `${n} ${n === 1 ? 'signal' : 'signaler'} i samtalet. ${data.isLead ? 'Samtalet ligger nu i ringlistan.' : 'Inget lead den här gången.'}`
          : 'Inga signaler i samtalet.',
    )
    const opener = $('[data-show-opener]')
    if (opener) {
      opener.hidden = !data.opener
      opener.textContent = data.opener ? `Öppna med: ”${data.opener}”` : ''
    }
    setText('[data-show-title]', data.title)
    box.dataset.kind = data.kind
  }

  function render(now: number) {
    if (!current) return
    const { data, plan: p } = current
    let tNow = 0
    let newest: Line | null = null
    for (const l of p.lines) {
      const on = now >= l.at
      if (on && l.li.hidden) {
        l.li.hidden = false
        newest = l
      }
      if (!on) {
        l.li.hidden = true
        continue
      }
      if (l.turn.gap) continue
      const prog = l.dur ? Math.min(1, (now - l.at) / l.dur) : 1
      const chars = Math.floor(prog * l.turn.text.length)
      if (chars !== l.shown) {
        l.shown = chars
        l.body.textContent = l.turn.text.slice(0, chars)
        l.li.classList.toggle('is-typing', prog < 1)
      }
      tNow = l.turn.start + (l.turn.end - l.turn.start) * prog
      l.li.classList.toggle('is-hit', l.hits.some((i) => p.fire[i] <= now))
    }
    if (newest) list.scrollTop = list.scrollHeight

    const done = now >= p.total
    if (done) tNow = data.duration
    const fired = data.signals.filter((_, i) => p.fire[i] <= now)
    fired.forEach((s) => (tNow = Math.max(tNow, s.t)))
    current.dots.forEach((d, i) => (d.hidden = !(p.fire[i] <= now)))
    current.chips.forEach((c, i) => (c.hidden = !(p.fire[i] <= now)))

    const { d, area } = curve(data, fired, tNow)
    $('[data-show-path]')?.setAttribute('d', d)
    $('[data-show-area]')?.setAttribute('d', area)

    // Chansen räknas upp mot varje ny signals värde.
    const k = fired.length
    let score = data.base
    if (k) {
      const prev = k > 1 ? fired[k - 2].v : data.base
      score = Math.round(prev + (fired[k - 1].v - prev) * ease((now - p.fire[k - 1]) / 700))
    }
    if (done) score = data.score
    if (score !== lastScore) {
      lastScore = score
      setText('[data-show-score]', String(score))
      const color = score >= 75 ? '#34d399' : score >= 50 ? '#e9d8a6' : '#8b8c96'
      box.style.setProperty('--show-dial', color)
      ticks.forEach((t) => t.classList.toggle('is-on', Number(t.dataset.showTick) < score))
    }

    // Värdet byggs upp med signalerna och landar på analysens belopp.
    let frac = 0
    if (k) frac = p.valueFrom[k - 1] + (p.valueTo[k - 1] - p.valueFrom[k - 1]) * ease((now - p.fire[k - 1]) / 900)
    if (!p.valueTo.some((v) => v > 0)) frac = ease((now - (p.total - 1400)) / 1200)
    if (done) frac = 1
    setText(
      '[data-show-value]',
      data.value > 0 ? money(data.value * frac) : done ? 'Inget belopp i samtalet' : '–',
    )

    setText(
      '[data-show-status]',
      done
        ? 'Analysen klar'
        : now < (p.lines[0]?.at ?? 0)
          ? 'Transkriberar…'
          : `Lyssnar · ${k} av ${data.signals.length} signaler`,
    )
    const bar = $('[data-show-bar]')
    if (bar) bar.style.width = `${Math.min(100, (now / p.total) * 100)}%`
    box.dataset.done = String(done)
    const end = $('[data-show-end]')
    if (end) end.hidden = !done
  }

  function run(data: ShowData) {
    stop()
    build(data)
    box.hidden = false
    if (reduced()) {
      render(Infinity)
      return
    }
    render(0)
    const start = performance.now()
    const tick = (t: number) => {
      const now = t - start
      render(now)
      if (current && now < current.plan.total) {
        raf = requestAnimationFrame(tick)
        return
      }
      if (loop) timer = setTimeout(() => loop && run(data), LOOP_PAUSE)
    }
    raf = requestAnimationFrame(tick)
  }

  const note = (text: string) => {
    const n = $('[data-show-note]')
    if (!n) return
    n.textContent = text
    n.hidden = !text
  }
  const kind = (text: string) => setText('[data-show-kind]', text)
  const reveal = () => {
    const r = box.getBoundingClientRect()
    if (r.top < 0 || r.bottom > innerHeight) box.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'nearest' })
  }

  const api: AnalysisShow = {
    get state() {
      return state
    },
    demo() {
      const data = demoData()
      if (!data) return
      loop = state === 'waiting'
      if (state !== 'waiting') {
        state = 'example'
        kind('Exempelsamtal')
        note('Ett påhittat samtal som visar hur analysen går till. Siffrorna är inte från era samtal.')
      }
      run(data)
      reveal()
    },
    wait(fileName) {
      const data = demoData()
      state = 'waiting'
      loop = true
      kind('Exempelsamtal medan ditt analyseras')
      note(`${fileName} transkriberas och analyseras. Under tiden visar vi hur det går till med ett påhittat exempel. Siffrorna nedan är inte ditt resultat.`)
      if (data) run(data)
      reveal()
    },
    play(data, fileName) {
      state = 'real'
      loop = false
      kind('Ditt samtal')
      note(fileName ? `Klart: ${fileName}` : '')
      run(data)
      reveal()
    },
    close() {
      stop()
      loop = false
      state = 'idle'
      box.hidden = true
    },
  }

  $('[data-show-close]')?.addEventListener('click', () => api.close())
  $('[data-show-replay]')?.addEventListener('click', () => {
    if (!current) return
    const keep = loop
    loop = false
    run(current.data)
    loop = keep
  })
  // Exemplets knapp går till uppladdningen: stäng showen så att ytan syns.
  $('[data-show-cta]')?.addEventListener('click', () => {
    if (current && !current.data.id) api.close()
  })
  controllers.set(box, api)
  return api
}

/**
 * Kopplar in alla [data-show]-scener och [data-show-open]-knappar under root.
 * Idempotent: redan kopplade element hoppas över. Returnerar en städfunktion
 * som stoppar uppspelningen.
 */
export function mountAnalysisShow(root: ParentNode = document) {
  const shows = [...root.querySelectorAll<HTMLElement>('[data-show]')].map(bind)
  root.querySelectorAll<HTMLElement>('[data-show-open]').forEach((btn) => {
    if (btn.dataset.bound) return
    btn.dataset.bound = '1'
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.showOpen || SHOW_ID)
      if (target) bind(target).demo()
    })
  })
  return () => shows.forEach((s) => s.state !== 'idle' && s.close())
}

/** Styrningen för en scen, till exempel den med id SHOW_ID. Kopplar in den vid behov. */
export function analysisShow(target: HTMLElement | string | null = SHOW_ID): AnalysisShow | null {
  const box = typeof target === 'string' ? document.getElementById(target) : target
  return box ? bind(box) : null
}
