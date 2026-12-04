'use client'

import { useEffect } from 'react'
import { mountDemo } from '@/lib/demo-play'
import { mountRoi } from '@/lib/roi'

/** Kopplar in räknaren. Renderar inget själv. */
export function RoiMount() {
  useEffect(() => mountRoi(), [])
  return null
}

/** Kopplar in demospelaren. Renderar inget själv. */
export function DemoMount() {
  useEffect(() => mountDemo(), [])
  return null
}
