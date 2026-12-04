'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** Läser om sidan med jämna mellanrum medan något samtal bearbetas. */
export function AutoRefresh({ active, seconds = 5 }: { active: boolean; seconds?: number }) {
  const router = useRouter()
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => router.refresh(), seconds * 1000)
    return () => clearInterval(t)
  }, [active, seconds, router])
  return null
}
