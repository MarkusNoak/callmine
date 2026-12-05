import type { SttWord } from '@/lib/turns'
import type { Turn } from '@/types'

export interface Transcription {
  language: string
  durationSeconds: number
  words: SttWord[]
  turns: Turn[]
  /**
   * Hur talarna togs fram. Bara Callmines egen tjänst anger det: "pyannote" är riktig
   * talaruppdelning, "stereo" en kanal per part och "none" betyder att allt är en talare.
   */
  diarization?: 'pyannote' | 'stereo' | 'none'
}

export interface TranscribeOptions {
  /** Produktnamn och bolagstermer som ska känns igen bättre. Används av Callmines tjänst. */
  hotwords?: string[]
}
