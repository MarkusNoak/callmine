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
  return () => document.removeEventListener('pointermove', move)
}
