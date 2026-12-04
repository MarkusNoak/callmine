'use client'

import { useEffect } from 'react'
import { startFx } from '@/lib/fx'

export function Fx() {
  useEffect(() => startFx(), [])
  return null
}
