'use client'

import { useEffect } from 'react'
import { mountNova } from '@/lib/nova/ui'

/** Monterar Nova en gång för hela appen. */
export function Nova() {
  useEffect(() => mountNova(), [])
  return null
}
