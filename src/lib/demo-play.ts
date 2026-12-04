/**
 * Demospelaren på sajten: spelar upp ett samtal medan Callmine hittar affären.
 * Ren DOM, så att den fungerar även i den statiska förhandsvisningen. Markupen
 * och alla data renderas av components/site/demo-player.tsx.
 */
const SPEED = 6 // ett samtal på två minuter spelas upp på ungefär tjugo sekunder
const W = 600
const H = 150

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function mountDemo(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-demo]').forEach((box) => {
    if (box.dataset.bound) return
    box.dataset.bound = '1'
    const duration = Number(box.dataset.duration)
    const base = Number(box.dataset.base)
    const points = JSON.parse(box.dataset.points ?? '[]') as { t: number; v: number }[]
    const $ = <T extends Element = HTMLElement>(s: string) => box.querySelector<T>(s)!
    const lines = [...box.querySelectorAll<HTMLElement>('[data-demo-list] [data-t]')]
    const dots = [...box.querySelectorAll<SVGElement>('[data-demo-dot]')]
    const agents = [...box.querySelectorAll<HTMLElement>('[data-demo-agent]')]
    const list = $('[data-demo-list]')
    const btn = $<HTMLButtonElement>('[data-demo-play]')
    const ring = $<SVGCircleElement>('[data-demo-ring]')
    const circ = Number(ring.dataset.c)
    const x = (s: number) => (s / duration) * W
    const y = (v: number) => H - (v / 100) * H

    let t = 0
    let playing = false
    let raf = 0
    let timers: ReturnType<typeof setTimeout>[] = []

    const render = () => {
      let shown = 0
      lines.forEach((l) => {
        const on = Number(l.dataset.t) <= t
        if (on && l.hidden) {
          l.hidden = false
          list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' })
        }
        if (!on) l.hidden = true
        if (on) shown++
      })
      $('[data-demo-empty]').hidden = shown > 0
      const reached = points.filter((p) => p.t <= t)
      const score = reached.length ? reached[reached.length - 1].v : base
      let d = `M0 ${y(base)}`
      let v = base
      for (const p of reached) {
        d += ` L${x(p.t) - 6} ${y(v)} L${x(p.t)} ${y(p.v)}`
        v = p.v
      }
      d += ` L${x(t)} ${y(v)}`
      $('[data-demo-path]').setAttribute('d', d)
      dots.forEach((dot, i) => dot.toggleAttribute('hidden', i >= reached.length))
      $('[data-demo-score]').textContent = String(score)
      ring.setAttribute('stroke-dasharray', `${(score / 100) * circ} ${circ}`)
      $('[data-demo-found]').textContent = reached.length ? `${reached.length} av ${points.length} signaler hittade` : 'Lyssnar…'
      $('[data-demo-time]').textContent = `${mmss(t)} / ${mmss(duration)}`
      $('[data-demo-bar]').style.width = `${(t / duration) * 100}%`
    }

    const finish = () => {
      playing = false
      btn.textContent = 'Spela igen'
      const res = $('[data-demo-result]')
      res.dataset.state = 'done'
      // Agenterna bockar av sina steg ett i taget, sedan kommer knapparna.
      agents.forEach((a, i) => timers.push(setTimeout(() => (a.dataset.on = 'true'), 500 + i * 650)))
      timers.push(setTimeout(() => ($('[data-demo-cta]').hidden = false), 500 + agents.length * 650))
    }

    const loop = (last: number) => (now: number) => {
      if (!playing) return
      t = Math.min(duration, t + ((now - last) / 1000) * SPEED)
      render()
      if (t >= duration) return finish()
      raf = requestAnimationFrame(loop(now))
    }

    btn.addEventListener('click', () => {
      if (playing) {
        playing = false
        cancelAnimationFrame(raf)
        btn.textContent = 'Fortsätt'
        return
      }
      if (t >= duration) {
        t = 0
        timers.forEach(clearTimeout)
        timers = []
        agents.forEach((a) => (a.dataset.on = 'false'))
        $('[data-demo-cta]').hidden = true
        $('[data-demo-result]').dataset.state = 'waiting'
      }
      playing = true
      btn.textContent = 'Pausa'
      raf = requestAnimationFrame(loop(performance.now()))
    })
    render()
  })
}
