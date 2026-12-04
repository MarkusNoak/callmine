/**
 * Ögonblicket en affär vinns: ett guldskimmer sveper över kortet, värdet
 * räknas upp och några fina guldkorn stiger och tonar bort. Drygt en sekund,
 * inget ljud och ingen konfetti. Ren DOM utan React, så att samma modul går
 * att bunta in i den statiska förhandsvisningen. Stilarna ligger i
 * app/styles/celebrate.css.
 */

/** Statusvärdet som betyder vunnen affär, som i LEAD_STATUSES. */
export const WON = 'won'

// Kortet eller huvudet som får skimret, närmast först.
const HOST = '[data-celebrate], [data-lead-row], article, .card, header'
const TOTAL = 1250
const SPARKS = 9

const money = (n: number) => `${Math.round(n).toLocaleString('sv-SE')} kr`
const ease = (t: number) => 1 - Math.pow(1 - t, 3)

function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

function make(tag: string, className: string, parent: HTMLElement) {
  const el = document.createElement(tag)
  el.className = className
  parent.appendChild(el)
  return el
}

/**
 * Firar på `el`. Med `value` räknas beloppet upp i en liten guldetikett.
 * `anchor` är elementet etiketten ska stå vid, annars står den i övre högra hörnet.
 */
function run(el: HTMLElement, value: number | undefined, anchor: HTMLElement | null) {
  if (el.dataset.celebrating) return
  el.dataset.celebrating = 'true'
  const still = reducedMotion()

  // Lagret behöver ett positionerat kort att ligga i.
  const restorePosition = getComputedStyle(el).position === 'static' ? el.style.position : null
  if (restorePosition !== null) el.style.position = 'relative'

  // Kornen stiger från statusväljaren om den finns i kortet, annars längs kortets underkant.
  const at = anchor && el.contains(anchor) ? anchor.getBoundingClientRect() : null

  const layer = make('div', `celebrate-layer${still ? ' celebrate-still' : ''}`, el)
  // Lagret kan ligga utanför elementet (rubriker får luft), så positioner räknas från lagret.
  const box = layer.getBoundingClientRect()
  layer.setAttribute('aria-hidden', 'true')
  const clip = make('div', 'celebrate-clip', layer)
  make('span', 'celebrate-edge', clip)
  if (!still) {
    make('span', 'celebrate-sheen', clip)
    for (let i = 0; i < SPARKS; i++) {
      const s = make('span', 'celebrate-spark', layer)
      s.style.setProperty('--x', at ? `${at.left - box.left + at.width / 2 + (Math.random() - 0.5) * 120}px` : `${8 + Math.random() * 84}%`)
      s.style.setProperty('--y', at ? `${at.top - box.top + at.height / 2}px` : 'calc(100% - 6px)')
      s.style.setProperty('--dx', `${(Math.random() - 0.5) * 28}px`)
      s.style.setProperty('--rise', `${46 + Math.random() * 54}px`)
      s.style.setProperty('--size', `${1.5 + Math.random() * 2}px`)
      s.style.setProperty('--delay', `${120 + Math.random() * 260}ms`)
    }
  }

  // Etiketten med beloppet. Den läses upp en gång för skärmläsare.
  const chip = make('span', 'celebrate-chip', layer)
  chip.setAttribute('role', 'status')
  const label = make('span', 'celebrate-chip-label', chip)
  label.textContent = 'Affär'
  const amount = value && value > 0 ? make('span', 'celebrate-chip-value', chip) : null
  if (!amount) label.textContent = 'Affär vunnen'
  if (at) {
    chip.style.left = `${at.left - box.left}px`
    chip.style.top = `${at.top - box.top - 22}px`
    chip.classList.add('celebrate-chip-anchored')
  }

  let frame = 0
  if (amount && value) {
    if (still) {
      amount.textContent = money(value)
    } else {
      const start = performance.now()
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / 800)
        amount.textContent = money(value * ease(t))
        if (t < 1) frame = requestAnimationFrame(tick)
      }
      amount.textContent = money(0)
      frame = requestAnimationFrame(tick)
    }
  }

  window.setTimeout(() => {
    cancelAnimationFrame(frame)
    layer.remove()
    if (restorePosition !== null) el.style.position = restorePosition
    delete el.dataset.celebrating
  }, TOTAL + 250)
}

/** Firar en vunnen affär på kortet eller huvudet `el`, med beloppet om det finns. */
export function celebrate(el: HTMLElement, value?: number) {
  run(el, value, null)
}

/**
 * Lyssnar på statusväljaren (select[data-lead-status]) i hela dokumentet. När
 * den nya statusen är vunnen firas närmaste kort eller huvud. Beloppet läses ur
 * data-value på väljaren eller på kortet. Returnerar en funktion som slutar lyssna.
 */
export function mountCelebrate() {
  const onChange = (e: Event) => {
    const select = e.target
    if (!(select instanceof HTMLSelectElement) || !select.matches('[data-lead-status]')) return
    if (select.value !== (select.dataset.wonValue || WON)) return
    const host = select.closest<HTMLElement>(HOST) ?? select.parentElement
    if (!host) return
    const value = Number(select.dataset.value || host.dataset.value || 0)
    run(host, value > 0 ? value : undefined, select)
  }
  document.addEventListener('change', onChange)
  return () => document.removeEventListener('change', onChange)
}
