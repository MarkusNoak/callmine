import { mountStarZoom } from './star-zoom'

/**
 * Små effekter som inte behöver React: ljuset som följer pekaren över korten.
 * Används både i appen och i den statiska förhandsvisningen.
 */
export function startFx() {
  let last: HTMLElement | null = null
  const move = (e: PointerEvent) => {
    const card = (e.target as Element | null)?.closest?.('.card') as HTMLElement | null
    if (last && last !== card) {
      last.style.removeProperty('--mx')
      last.style.removeProperty('--my')
    }
    last = card
    if (!card) return
    const r = card.getBoundingClientRect()
    card.style.setProperty('--mx', `${e.clientX - r.left}px`)
    card.style.setProperty('--my', `${e.clientY - r.top}px`)
  }
  document.addEventListener('pointermove', move, { passive: true })

  // Klockor som går i realtid, med sekunder.
  const tick = () => {
    const now = new Date().toLocaleTimeString('sv-SE', { timeZone: 'Europe/Stockholm' })
    document.querySelectorAll<HTMLElement>('[data-clock]').forEach((el) => (el.textContent = now))
  }
  tick()
  const clock = setInterval(tick, 1000)
  // Menyer som <details>: stäng vid klick utanför, vid val och med Esc.
  const closeMenus = (e: Event) => {
    const target = e.target as Element | null
    document.querySelectorAll<HTMLDetailsElement>('details[data-menu][open]').forEach((d) => {
      const picked = target?.closest?.('a') && d.contains(target)
      if (picked || !d.contains(target) || (e instanceof KeyboardEvent && e.key === 'Escape')) d.open = false
    })
  }
  const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeMenus(e)
  document.addEventListener('click', closeMenus)
  document.addEventListener('keydown', onKey)
  // Länkar till ett ankare inuti en hopfälld del (t.ex. Dela) öppnar den först.
  const openForHash = (e: Event) => {
    const link = (e.target as Element | null)?.closest?.('a[href*="#"]') as HTMLAnchorElement | null
    const id = link?.hash.slice(1)
    if (!id) return
    const target = document.getElementById(id)
    const box = target?.closest<HTMLDetailsElement>('details[data-open-on-hash]')
    if (box && !box.open) box.open = true
  }
  document.addEventListener('click', openForHash, true)
  const unzoom = mountStarZoom()
  return () => {
    document.removeEventListener('pointermove', move)
    clearInterval(clock)
    unzoom()
    document.removeEventListener('click', closeMenus)
    document.removeEventListener('keydown', onKey)
    document.removeEventListener('click', openForHash, true)
  }
}
