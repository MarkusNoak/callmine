import { ImageResponse } from 'next/og'
import { connection } from 'next/server'
import { isReady, listCalls } from '@/lib/data'
import { cardText, creditFor, dealOfWeek } from '@/lib/share/deal-of-week'

const GOLD = '#e9d8a6'
const INK = '#f2f1ee'
const MUTED = '#9b9ba4'

/**
 * Veckans affär som PNG, 1200 x 630, rätt format för LinkedIn. Bara flexbox
 * och inline-stil, och standardtypsnittet, så att bilden ritas utan nätet.
 */
export async function GET(request: Request) {
  await connection()
  if (!isReady()) return new Response('Appen är inte konfigurerad.', { status: 503 })
  const params = new URL(request.url).searchParams
  const deal = dealOfWeek(await listCalls())
  if (!deal) return new Response('Ingen affär att visa ännu.', { status: 404 })
  // Anonymt som standard: kunden har inte bett om att synas.
  const t = cardText(deal, { anon: params.get('anon') !== '0', seller: creditFor(deal, params.get('seller')) })
  const big = t.value.length > 12 ? 104 : 128

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '56px 64px',
        color: INK,
        backgroundColor: '#06070a',
        backgroundImage:
          'radial-gradient(circle at 88% 8%, rgba(233,216,166,0.20), rgba(233,216,166,0) 46%), radial-gradient(circle at 6% 100%, rgba(185,180,255,0.16), rgba(185,180,255,0) 50%)',
        border: '1px solid rgba(233,216,166,0.22)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', fontSize: 20, letterSpacing: 4, textTransform: 'uppercase', color: GOLD }}>
          {`${t.title} · ${t.label}`}
        </div>
        <div
          style={{
            display: 'flex',
            padding: '8px 18px',
            borderRadius: 999,
            fontSize: 18,
            letterSpacing: 2,
            textTransform: 'uppercase',
            color: deal.kind === 'open' ? GOLD : '#a3e6c4',
            border: `1px solid ${deal.kind === 'open' ? 'rgba(233,216,166,0.4)' : 'rgba(163,230,196,0.4)'}`,
          }}
        >
          {t.status}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', fontSize: big, lineHeight: 1, letterSpacing: -4, color: '#f7f1df' }}>{t.value}</div>
        <div style={{ display: 'flex', marginTop: 22, fontSize: 36, color: INK }}>{t.customer}</div>
        <div style={{ display: 'flex', marginTop: 8, fontSize: 24, color: MUTED }}>{t.seller}</div>
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 48 }}>
        {t.quote ? (
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, paddingLeft: 24, borderLeft: `3px solid ${GOLD}` }}>
            <div style={{ display: 'flex', fontSize: 16, letterSpacing: 3, textTransform: 'uppercase', color: MUTED }}>Kunden sa</div>
            <div style={{ display: 'flex', marginTop: 10, fontSize: 26, lineHeight: 1.35, color: INK }}>{`"${t.quote}"`}</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flex: 1 }} />
        )}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', fontSize: 44, color: GOLD }}>{t.days}</div>
          <div style={{ display: 'flex', fontSize: 18, color: MUTED }}>{t.daysNote}</div>
          <div style={{ display: 'flex', alignItems: 'center', marginTop: 26, gap: 12 }}>
            <svg width="34" height="34" viewBox="0 0 32 32">
              <rect width="32" height="32" rx="10" fill="#f2f1ee" />
              <path
                d="M7 18.5h3l2.2-5 3.3 9 3.1-11 2.4 7H25"
                fill="none"
                stroke="#06070a"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="25" cy="18.5" r="1.6" fill="#d4a63a" />
            </svg>
            <div style={{ display: 'flex', fontSize: 20, color: INK }}>Hittad av Callmine</div>
          </div>
        </div>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      // Affären byts varje vecka, så bilden får inte fastna i någon cache.
      headers: { 'Cache-Control': 'no-store', 'Content-Disposition': 'inline; filename="veckans-affar.png"' },
    },
  )
}
