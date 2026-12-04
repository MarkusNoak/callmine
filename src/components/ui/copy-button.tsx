'use client'

import { useState } from 'react'

export function CopyButton({ text, label = 'Kopiera', className = 'btn' }: { text: string; label?: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  return (
    <button
      type="button"
      className={className}
      onClick={() =>
        navigator.clipboard.writeText(text).then(
          () => setState('done'),
          () => setState('failed'),
        )
      }
    >
      {state === 'done' ? 'Kopierad' : state === 'failed' ? 'Gick inte' : label}
    </button>
  )
}
