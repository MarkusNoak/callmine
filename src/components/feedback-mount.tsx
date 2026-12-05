'use client'

import { useEffect } from 'react'
import { mountFeedback } from '@/lib/feedback-ui'

/** Kopplar in "Stämmer det?" och "Rätta värdet". Renderar inget själv; arbetet görs i ren DOM. */
export function FeedbackMount() {
  useEffect(() => mountFeedback(), [])
  return null
}
