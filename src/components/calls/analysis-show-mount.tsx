'use client'

import { useEffect } from 'react'
import { mountAnalysisShow } from '@/lib/analysis-show'

/** Kopplar in analysshowen. Renderar inget själv. */
export function AnalysisShowMount() {
  useEffect(() => mountAnalysisShow(), [])
  return null
}
