/**
 * Profilredigeraren: lägga till och ta bort rader, förhandsvisa hur profilen
 * används, fylla i från webbplatsen och spara. Ren DOM, så att sidan fungerar
 * även i den statiska förhandsvisningen. Markupen kommer från components/profile.
 */
import type { BusinessProfile } from './types'

const list = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

function rowsOf(form: HTMLElement, kind: string) {
  return [...form.querySelectorAll<HTMLElement>(`[data-rows="${kind}"] [data-row]`)]
}
const val = (root: ParentNode, name: string) => root.querySelector<HTMLInputElement>(`[name="${name}"]`)?.value.trim() ?? ''

export function collect(form: HTMLElement): BusinessProfile {
  const checked = form.querySelector<HTMLInputElement>('[name="tone.address"]:checked')?.value
  return {
    company: val(form, 'company'),
    website: val(form, 'website'),
    industry: val(form, 'industry'),
    offering: val(form, 'offering'),
    products: rowsOf(form, 'products')
      .map((r) => ({
        name: val(r, 'name'),
        price: Number(val(r, 'price').replace(/\s/g, '').replace(',', '.')) || 0,
        unit: (val(r, 'unit') || 'månad') as BusinessProfile['products'][number]['unit'],
        per_user: !!r.querySelector<HTMLInputElement>('[name="per_user"]')?.checked,
        note: val(r, 'note'),
      }))
      .filter((p) => p.name),
    signals: rowsOf(form, 'signals')
      .map((r) => ({ phrase: val(r, 'phrase'), kind: (val(r, 'kind') || 'buying_signal') as BusinessProfile['signals'][number]['kind'] }))
      .filter((s) => s.phrase),
    icp: { industries: list(val(form, 'icp.industries')), size: val(form, 'icp.size'), regions: list(val(form, 'icp.regions')) },
    tone: {
      address: checked === 'ni' ? 'ni' : 'du',
      style: (val(form, 'tone.style') || 'personlig') as BusinessProfile['tone']['style'],
      signoff: val(form, 'tone.signoff'),
      avoid: val(form, 'tone.avoid'),
      example: val(form, 'tone.example'),
    },
  }
}

function setVal(root: ParentNode, name: string, v: string) {
  const el = root.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[name="${name}"]`)
  if (el) el.value = v
}

function addRow(form: HTMLElement, kind: string) {
  const tpl = form.querySelector<HTMLElement>(`[data-template="${kind}"]`)
  const box = form.querySelector(`[data-rows="${kind}"]`)
  if (!tpl || !box) return null
  // En dold div, inte <template>: React kan inte hydrera templateinnehåll.
  const src = tpl.firstElementChild
  if (!src) return null
  const row = src.cloneNode(true) as HTMLElement
  box.appendChild(row)
  return row
}

/** Fyller formuläret med ett utkast, till exempel från webbplatsen. */
export function fill(form: HTMLElement, p: BusinessProfile) {
  setVal(form, 'company', p.company)
  setVal(form, 'website', p.website)
  setVal(form, 'industry', p.industry)
  setVal(form, 'offering', p.offering)
  for (const kind of ['products', 'signals']) rowsOf(form, kind).forEach((r) => r.remove())
  for (const x of p.products) {
    const r = addRow(form, 'products')
    if (!r) continue
    setVal(r, 'name', x.name)
    setVal(r, 'price', x.price ? String(x.price) : '')
    setVal(r, 'unit', x.unit)
    setVal(r, 'note', x.note)
    const c = r.querySelector<HTMLInputElement>('[name="per_user"]')
    if (c) c.checked = x.per_user
  }
  for (const s of p.signals) {
    const r = addRow(form, 'signals')
    if (!r) continue
    setVal(r, 'phrase', s.phrase)
    setVal(r, 'kind', s.kind)
  }
  setVal(form, 'icp.industries', p.icp.industries.join(', '))
  setVal(form, 'icp.size', p.icp.size)
  setVal(form, 'icp.regions', p.icp.regions.join(', '))
  form.querySelectorAll<HTMLInputElement>('[name="tone.address"]').forEach((r) => (r.checked = r.value === p.tone.address))
  setVal(form, 'tone.style', p.tone.style)
  setVal(form, 'tone.signoff', p.tone.signoff)
  setVal(form, 'tone.avoid', p.tone.avoid)
  setVal(form, 'tone.example', p.tone.example)
}

const kr = (n: number) => `${Math.round(n).toLocaleString('sv-SE')} kr`

/** Förhandsvisningen: så här låter en öppningsfras och så här räknas ett värde med profilen. */
function preview(form: HTMLElement, root: HTMLElement) {
  const p = collect(form)
  const set = (k: string, t: string) => root.querySelectorAll(`[data-preview="${k}"]`).forEach((el) => (el.textContent = t))
  const you = p.tone.address === 'ni' ? 'ni' : 'du'
  const greet = p.tone.style === 'formell' ? 'Hej Peter Wall,' : 'Hej Peter,'
  const offer = p.products[0]?.name.toLowerCase() || 'erbjudandet'
  const body =
    p.tone.style === 'formell'
      ? `${you === 'ni' ? 'Ni' : 'Du'} efterfrågade en offert på ${offer} för sex nya användare. Den är nu klar och jag går gärna igenom den.`
      : `${you === 'ni' ? 'Ni' : 'Du'} bad om en offert på ${offer} för sex nya användare. Jag har den klar, ska vi ta två minuter på torsdag?`
  set('opener', `${greet} ${body}`)
  set('signoff', `${p.tone.signoff || 'Hälsningar'}\nElin, ${p.company || 'ert bolag'}`)
  const unitPrice = p.products.find((x) => x.per_user && x.price > 0) ?? p.products.find((x) => x.price > 0)
  set(
    'value',
    unitPrice
      ? unitPrice.per_user
        ? `6 × ${kr(unitPrice.price)} per ${unitPrice.unit} = ${kr(unitPrice.price * 6)} per ${unitPrice.unit}`
        : `${kr(unitPrice.price)} per ${unitPrice.unit}`
      : 'Lägg in ett pris, så räknas värdet på er prislista i stället för en uppskattning.',
  )
  set('signals', p.signals.length ? p.signals.map((s) => `”${s.phrase}”`).join('  ·  ') : 'Inga egna fraser ännu.')
  const parts = [!!p.company && !!p.offering, p.products.some((x) => x.price > 0), p.signals.length >= 3, p.icp.industries.length > 0, !!p.tone.signoff]
  const done = parts.filter(Boolean).length
  set('progress', `${done} av ${parts.length} delar ifyllda`)
  root.querySelectorAll<HTMLElement>('[data-progress-bar]').forEach((b) => (b.style.width = `${(done / parts.length) * 100}%`))
}

export function mountProfileEditor(doc: ParentNode = document) {
  doc.querySelectorAll<HTMLElement>('[data-profile]').forEach((root) => {
    if (root.dataset.bound) return
    root.dataset.bound = '1'
    const form = root.querySelector<HTMLElement>('[data-profile-form]')!
    const status = (t: string, tone: 'ok' | 'bad' | 'muted' = 'muted') => {
      const el = root.querySelector<HTMLElement>('[data-profile-status]')
      if (el) {
        el.textContent = t
        el.dataset.tone = tone
      }
    }
    const refresh = () => preview(form, root)

    root.addEventListener('click', async (e) => {
      const t = e.target as HTMLElement
      const add = t.closest<HTMLElement>('[data-add]')
      if (add) {
        const row = addRow(form, add.dataset.add!)
        row?.querySelector<HTMLInputElement>('input')?.focus()
        refresh()
        return
      }
      if (t.closest('[data-remove]')) {
        t.closest('[data-row]')?.remove()
        refresh()
        return
      }
      if (t.closest('[data-profile-save]')) {
        status('Sparar…')
        const res = await fetch('/api/profile', {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(collect(form)),
        }).catch(() => null)
        const data = res ? await res.json().catch(() => ({})) : null
        if (!res) status('Sparas inte i förhandsvisningen. I appen sparas profilen direkt.', 'muted')
        else if (res.ok) status(data.demo ? 'Sparad (exempelläget sparar inte på riktigt).' : 'Sparad. Nya samtal analyseras med profilen.', 'ok')
        else status(data.error ?? 'Kunde inte spara.', 'bad')
        return
      }
      if (t.closest('[data-profile-draft]')) {
        const url = root.querySelector<HTMLInputElement>('[name="draft-url"]')?.value ?? ''
        const btn = t.closest<HTMLButtonElement>('[data-profile-draft]')!
        btn.disabled = true
        root.dataset.drafting = 'true'
        status('Läser webbplatsen, det tar en halv minut…')
        const res = await fetch('/api/profile/draft', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ url }),
        }).catch(() => null)
        const data = res ? await res.json().catch(() => ({})) : null
        btn.disabled = false
        root.dataset.drafting = 'false'
        if (!res) return status('Webbplatsen kan inte läsas i förhandsvisningen. I appen fyller AI:n i profilen åt dig.')
        if (!res.ok || !data.profile) return status(data.error ?? 'Webbplatsen kunde inte läsas.', 'bad')
        fill(form, data.profile)
        refresh()
        root.querySelectorAll('[data-filled]').forEach((el) => el.classList.remove('profile-flash'))
        void (root as HTMLElement).offsetWidth
        root.querySelectorAll('[data-filled]').forEach((el) => el.classList.add('profile-flash'))
        status(
          data.demo ? 'Exempelläget fyller i exempelbolaget. Granska och spara.' : 'Utkastet är ifyllt. Granska, rätta och spara.',
          'ok',
        )
      }
    })
    root.addEventListener('input', refresh)
    root.addEventListener('change', refresh)
    refresh()
  })
}
