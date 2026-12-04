/**
 * Stjärnan växer ut till leadsidan: när man klickar på en affär i
 * stjärnkartan sprider sig dess ljus över skärmen medan sidan byts, och
 * tonar sedan bort över den nya sidan. Ren DOM, så att det fungerar både i
 * appen och i förhandsvisningen. Navigeringen själv sköts av länken.
 */
export function onStarClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const star = (e.target as Element | null)?.closest?.<HTMLElement>('a.star')
  if (!star) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const r = star.getBoundingClientRect()
  const color = getComputedStyle(star).getPropertyValue('--c').trim() || '#e9d8a6'
  const zoom = document.createElement('div')
  zoom.className = 'star-zoom'
  zoom.setAttribute('aria-hidden', 'true')
  // Ljuset ska nå skärmens längsta hörn från stjärnans plats.
  const far = Math.hypot(Math.max(r.left, innerWidth - r.left), Math.max(r.top, innerHeight - r.top))
  zoom.style.cssText = `--x:${r.left}px;--y:${r.top}px;--c:${color};--r:${far * 2.2}px`
  zoom.innerHTML = '<i class="star-zoom-glow"></i><i class="star-zoom-ring"></i>'
  document.body.appendChild(zoom)
  setTimeout(() => zoom.classList.add('star-zoom-out'), 520)
  setTimeout(() => zoom.remove(), 1300)
}

export function mountStarZoom() {
  document.addEventListener('click', onStarClick, true)
  return () => document.removeEventListener('click', onStarClick, true)
}
