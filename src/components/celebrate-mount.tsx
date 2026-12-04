'use client'

import { useEffect } from 'react'
import { mountCelebrate } from '@/lib/celebrate'

/** Kopplar in firandet när en affär vinns. Renderar inget själv; arbetet görs i ren DOM. */
export function CelebrateMount() {
  useEffect(() => mountCelebrate(), [])
  return null
}
