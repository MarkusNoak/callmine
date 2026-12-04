/**
 * Räknaren på sajten. Ren DOM, så att den fungerar både i appen och i den
 * statiska förhandsvisningen. Markupen renderas av components/site/roi.tsx.
 */
export const ROI = { signalRate: 0.03, recover: 0.2, workdays: 21 }

export function roiCalc(sellers: number, calls: number, deal: number) {
  const month = sellers * calls * ROI.workdays
  const missed = month * ROI.signalRate
  const value = missed * deal
  return { month, missed, value, won: value * ROI.recover }
}

const kr = (n: number) => `${Math.round(n).toLocaleString('sv-SE')} kr`
const num = (n: number) => Math.round(n).toLocaleString('sv-SE')

export function mountRoi(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-roi]').forEach((box) => {
    if (box.dataset.bound) return
    box.dataset.bound = '1'
    const inputs = [...box.querySelectorAll<HTMLInputElement>('input[type=range]')]
    const update = () => {
      const v = Object.fromEntries(inputs.map((i) => [i.name, Number(i.value)]))
      inputs.forEach((i) => {
        const p = ((Number(i.value) - Number(i.min)) / (Number(i.max) - Number(i.min))) * 100
        i.style.setProperty('--p', `${p}%`)
        const out = box.querySelector(`[data-roi-val="${i.name}"]`)
        if (out) out.textContent = num(Number(i.value))
      })
      const r = roiCalc(v.sellers, v.calls, v.deal)
      const set = (k: string, s: string) => box.querySelectorAll(`[data-roi-out="${k}"]`).forEach((el) => (el.textContent = s))
      set('month', num(r.month))
      set('missed', num(r.missed))
      set('value', kr(r.value))
      set('won', kr(r.won))
      set('year', kr(r.won * 12))
    }
    inputs.forEach((i) => i.addEventListener('input', update))
    update()
  })
}
