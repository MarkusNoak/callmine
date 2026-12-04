'use client'

import { useEffect } from 'react'
import { mountNova } from '@/lib/nova/ui'
import { mountMorning } from '@/lib/morning'

/** Monterar Nova och morgonvyn en gång för hela appen. */
export function Nova() {
  useEffect(() => mountNova(), [])
  useEffect(() => mountMorning(), [])
  return null
}
