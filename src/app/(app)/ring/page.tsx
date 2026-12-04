import type { Metadata } from 'next'
import { connection } from 'next/server'
import { customerOf } from '@/components/calls/lead-table'
import { SwipeDeck, type RingLead } from '@/components/mobile/swipe-deck'
import { NotConfigured } from '@/components/ui/page-head'
import { isOpen, isReady, listCalls } from '@/lib/data'

export const metadata: Metadata = { title: 'Ringläge · Callmine' }

/** Säljarens ringläge: öppna leads som kort att svepa igenom på telefonen, bäst först. */
export default async function Ring() {
  await connection()
  if (!isReady()) return <NotConfigured />

  const calls = await listCalls()
  const leads: RingLead[] = calls
    .filter(isOpen)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .map((c) => {
      const a = c.analysis
      const signal = a?.signals[0]
      return {
        id: c.id,
        name: customerOf(c),
        // Bolaget visas bara när namnet ovan är en person.
        sub: [a?.customer_name && a?.company, c.seller_name && `Säljare ${c.seller_name}`].filter(Boolean).join(' · '),
        score: c.score,
        value: c.deal_value ?? a?.estimated_value_sek ?? 0,
        signal: signal?.type ?? null,
        quote: signal?.quote ?? null,
        at: signal?.timestamp ?? null,
        opener: a?.suggested_opener || null,
        phone: c.customer_phone,
        contacted: c.lead_status === 'contacted',
      }
    })

  return <SwipeDeck leads={leads} />
}
