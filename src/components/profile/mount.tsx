'use client'

import { useEffect } from 'react'
import { mountProfileEditor } from '@/lib/profile/editor'

/** Kopplar in redigeraren. Renderar inget själv. */
export function ProfileMount() {
  useEffect(() => mountProfileEditor(), [])
  return null
}
