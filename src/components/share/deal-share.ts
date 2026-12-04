/**
 * Reglagen på sidan Veckans affär. Ren DOM, så att anonymiseringen och
 * kopieringen fungerar i appen och i den statiska förhandsvisningen.
 */
import { cardText, imageUrl, linkedInText, slackText, type DealOfWeek, type ShareOptions } from '@/lib/share/deal-of-week'

const isStatic = () => location.protocol === 'file:' || !!document.querySelector('section[data-route]')

// Urklippet kräver säker anslutning; i en fil faller vi tillbaka på markering.
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

function flash(button: HTMLButtonElement, label: string) {
  const original = button.dataset.label ?? button.textContent ?? ''
  button.dataset.label = original
  button.textContent = label
  window.setTimeout(() => (button.textContent = original), 2400)
}

export function mountDealShare() {
  const root = document.querySelector<HTMLElement>('[data-deal-share]')
  const raw = document.getElementById('deal-share-data')?.textContent
  if (!root || !raw) return
  let deal: DealOfWeek
  try {
    deal = JSON.parse(raw)
  } catch {
    return
  }
  const anon = root.querySelector<HTMLInputElement>('[data-deal-anon]')
  const seller = root.querySelector<HTMLSelectElement>('[data-deal-seller]')
  const text = root.querySelector<HTMLTextAreaElement>('[data-deal-text]')
  const download = root.querySelector<HTMLAnchorElement>('[data-deal-download]')
  const linkedin = root.querySelector<HTMLButtonElement>('[data-deal-linkedin]')
  const slack = root.querySelector<HTMLButtonElement>('[data-deal-slack]')
  const options = (): ShareOptions => ({ anon: anon?.checked ?? true, seller: seller?.value ?? '' })

  const render = () => {
    const o = options()
    const t = cardText(deal, o)
    const set = (key: string, value: string | null) =>
      document.querySelectorAll<HTMLElement>(`[data-deal="${key}"]`).forEach((el) => (el.textContent = value ?? ''))
    set('customer', t.customer)
    set('seller', t.seller)
    set('quote', t.quote)
    if (download) download.href = imageUrl(o)
    if (text) text.value = linkedInText(deal, o)
  }

  const onLinkedIn = async () => {
    if (!linkedin || !text) return
    flash(linkedin, (await copy(text.value)) ? 'Kopierad, klistra in på LinkedIn' : 'Gick inte att kopiera')
  }
  const onSlack = async () => {
    if (!slack) return
    const message = slackText(deal, options())
    if (!isStatic()) {
      const res = await fetch(`/api/calls/${deal.callId}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: message }),
      }).catch(() => null)
      if (res?.ok) return flash(slack, 'Skickat till Slack')
    }
    // Ingen webhook kopplad: kopiera, så räcker det att klistra in i kanalen.
    flash(slack, (await copy(message)) ? 'Kopierat, klistra in i Slack' : 'Gick inte att kopiera')
  }

  anon?.addEventListener('change', render)
  seller?.addEventListener('change', render)
  linkedin?.addEventListener('click', onLinkedIn)
  slack?.addEventListener('click', onSlack)
  render()
  return () => {
    anon?.removeEventListener('change', render)
    seller?.removeEventListener('change', render)
    linkedin?.removeEventListener('click', onLinkedIn)
    slack?.removeEventListener('click', onSlack)
  }
}
