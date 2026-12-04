'use client'

import { useEffect } from 'react'
import { startDemoFeed } from '@/lib/live'

/** Startar det simulerade livelagret i exempelläget. Renderar inget själv. */
export function LiveDemo() {
  useEffect(() => startDemoFeed(), [])
  return null
}
