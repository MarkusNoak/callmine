import { connection } from 'next/server'
import { DealCard } from '@/components/share/deal-card'
import { DealShareMount } from '@/components/share/deal-share-mount'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { isReady, listCalls } from '@/lib/data'
import { creditFor, dealOfWeek, imageUrl, linkedInText, TEAM, titleOf } from '@/lib/share/deal-of-week'

export default async function DealOfWeekPage() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const deal = dealOfWeek(await listCalls())
  if (!deal) {
    return (
      <div>
        <PageHead
          eyebrow="Dela"
          title="Veckans affär"
          lede="När Callmine har hittat en möjlighet i ett samtal dyker den upp här, redo att dela med teamet och på LinkedIn."
        />
      </div>
    )
  }
  // Anonymt som standard: kunden har inte bett om att synas på LinkedIn.
  const options = { anon: true, seller: creditFor(deal, deal.seller) }
  const lede =
    deal.kind === 'open'
      ? 'Ingen affär är vunnen än den här månaden, så här är den största möjligheten som ligger öppen. Den kallas inte räddad förrän den är det.'
      : 'Den största affären som började som en signal i ett samtal. Dela den med teamet, eller på LinkedIn med säljaren i centrum.'

  return (
    <div data-deal-share>
      <PageHead eyebrow="Dela" title={titleOf(deal)} lede={lede} />
      {/* Affären som data, så att reglagen kan skriva om texterna utan att fråga servern. */}
      <script type="application/json" id="deal-share-data" dangerouslySetInnerHTML={{ __html: JSON.stringify(deal).replace(/</g, '\\u003c') }} />
      <div className="deal-share-grid">
        <DealCard deal={deal} options={options} />

        <aside className="card deal-share-panel">
          <p className="micro rule">Inställningar</p>
          <label className="deal-share-row">
            <input type="checkbox" defaultChecked data-deal-anon />
            <span>
              Anonymisera kunden
              <small>Visar bransch och ort i stället för namnet. Kunden kanske inte vill synas.</small>
            </span>
          </label>
          <label className="deal-share-field">
            <span>Äran till</span>
            <select defaultValue={options.seller} data-deal-seller>
              {deal.sellers.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
              <option value={TEAM}>Hela säljteamet</option>
            </select>
          </label>

          <p className="micro rule mt-2">Dela</p>
          <div className="deal-share-actions">
            <a className="btn" href={imageUrl(options)} download="veckans-affar.png" data-deal-download>
              Ladda ner bild
            </a>
            <button type="button" className="btn btn-ghost" data-deal-linkedin>
              Kopiera text till LinkedIn
            </button>
            <button type="button" className="btn btn-ghost" data-deal-slack>
              Skicka till Slack
            </button>
          </div>
          <p className="deal-share-hint">Slack är internt, där står kundens riktiga namn.</p>

          <label className="deal-share-field">
            <span>Inlägget</span>
            <textarea rows={11} defaultValue={linkedInText(deal, options)} data-deal-text />
          </label>
        </aside>
      </div>
      <DealShareMount />
    </div>
  )
}
