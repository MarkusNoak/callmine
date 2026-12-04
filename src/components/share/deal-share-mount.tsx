'use client'

import { useEffect } from 'react'
import { mountDealShare } from './deal-share'

/** Kopplar reglagen på sidan; själva arbetet görs i ren DOM. */
export function DealShareMount() {
  useEffect(() => mountDealShare(), [])
  return null
}
