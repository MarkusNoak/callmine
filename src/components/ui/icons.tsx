import type { AgentId } from '@/types'

type Extra = 'phone' | 'plug' | 'slack' | 'upload' | 'chevron-down' | 'chevron-right' | 'plus' | 'x' | 'check' | 'wave'

/** En ikonstil i hela appen: 24-rutnät, linje 1.6, runda ändar och hörn. */
const P: Record<AgentId | Extra, string> = {
  crm: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7l8 6 8-6"/>',
  followup: '<path d="M4 12l16-8-6 16-2.5-6.5L4 12z"/>',
  booking: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  coach: '<path d="M12 3l2.4 5.6L20 9.3l-4.3 3.9 1.2 5.8L12 16.1 7.1 19l1.2-5.8L4 9.3l5.6-.7L12 3z"/>',
  slack: '<path d="M8 3a2 2 0 100 4h2V5a2 2 0 00-2-2zM3 10a2 2 0 002 2h5V8H5a2 2 0 00-2 2zM16 21a2 2 0 100-4h-2v2a2 2 0 002 2zM21 14a2 2 0 00-2-2h-5v4h5a2 2 0 002-2z"/>',
  quote: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
  churn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  nudge: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>',
  briefing: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  phone: '<path d="M5 4h3l2 5-2.5 1.5a11 11 0 005 5L14 13l5 2v3a2 2 0 01-2 2A15 15 0 013 6a2 2 0 012-2z"/>',
  plug: '<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 01-12 0V8zM12 17v5"/>',
  upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 14v4a2 2 0 002 2h10a2 2 0 002-2v-4"/>',
  'chevron-down': '<path d="M6 9l6 6 6-6"/>',
  'chevron-right': '<path d="M9 6l6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  wave: '<path d="M3 12h3l2-5 4 10 3-7 2 2h4"/>',
}

export type IconName = keyof typeof P

const SIZE = { sm: 'icon icon-sm', md: 'icon icon-md', lg: 'icon icon-lg' }

/** Storlekarna: sm 14 px (i knappar), md 16 px (standard), lg 18 px (i ikonrutor). */
export function Icon({ name, size = 'md', className = '' }: { name: IconName; size?: keyof typeof SIZE; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${SIZE[size]} ${className}`.trim()}
      aria-hidden
      dangerouslySetInnerHTML={{ __html: P[name] }}
    />
  )
}
