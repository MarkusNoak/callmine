/**
 * Ångra-raden: när Callmine gör något åt säljaren visas en rad längst ned med
 * en nedräkning. Hinner man trycka Ångra görs ingenting. Ren DOM, så att samma
 * kod fungerar i appen och i förhandsvisningen.
 */

type Opts = { ms?: number; label?: string; onUndo?: () => void }

let stack: HTMLElement | null = null

function host() {
  if (stack && document.body.contains(stack)) return stack
  stack = document.createElement('div')
  stack.className = 'undo-stack'
  stack.setAttribute('role', 'status')
  stack.setAttribute('aria-live', 'polite')
  document.body.appendChild(stack)
  return stack
}

/** Den översta raden visar hur många fler som väntar bakom. */
function sync() {
  const bars = [...host().children] as HTMLElement[]
  bars.forEach((b) => b.querySelector('.undo-more')?.remove())
  const top = bars.at(-1)
  if (!top || bars.length < 2) return
  const more = document.createElement('span')
  more.className = 'undo-more font-mono'
  more.textContent = `+${bars.length - 1}`
  top.querySelector('.undo-count')?.before(more)
}

/** Visar raden och kör `commit` när tiden gått ut, om ingen ångrat. */
export function undo(text: string, commit: () => void | Promise<unknown> = () => {}, opts: Opts = {}) {
  const ms = opts.ms ?? 10000
  const bar = document.createElement('div')
  bar.className = 'undo-bar'
  bar.style.setProperty('--ms', `${ms}ms`)
  bar.innerHTML = `<span class="undo-mark" aria-hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span class="undo-text"></span><span class="undo-count font-mono"></span><button type="button" class="undo-btn">Ångra</button><i class="undo-line"></i>`
  bar.querySelector('.undo-text')!.textContent = text
  const count = bar.querySelector<HTMLElement>('.undo-count')!
  const btn = bar.querySelector<HTMLButtonElement>('.undo-btn')!
  host().appendChild(bar)
  while (host().children.length > 3) host().firstElementChild?.remove()
  sync()

  const start = Date.now()
  const tick = setInterval(() => {
    count.textContent = `${Math.max(0, Math.ceil((ms - (Date.now() - start)) / 1000))} s`
  }, 200)
  count.textContent = `${Math.ceil(ms / 1000)} s`

  const close = (msg?: string) => {
    clearInterval(tick)
    clearTimeout(timer)
    if (msg) {
      bar.classList.add('undo-done')
      bar.querySelector('.undo-text')!.textContent = msg
      count.textContent = ''
      btn.remove()
      setTimeout(() => bar.classList.add('undo-out'), 1400)
    } else bar.classList.add('undo-out')
    setTimeout(() => {
      bar.remove()
      sync()
    }, 1900)
  }
  const timer = setTimeout(() => {
    Promise.resolve(commit()).catch(() => {})
    close()
  }, ms)
  btn.addEventListener('click', () => {
    opts.onUndo?.()
    close('Ångrat. Inget skickades.')
  })
  return () => close()
}

declare global {
  interface Window {
    callmineUndo?: typeof undo
  }
}
if (typeof window !== 'undefined') window.callmineUndo = undo
