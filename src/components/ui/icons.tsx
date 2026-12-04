import type { AgentId } from '@/types'

const P: Record<AgentId | 'phone' | 'plug' | 'slack', string> = {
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
}

export function Icon({ name, className = 'size-4' }: { name: keyof typeof P; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
      dangerouslySetInnerHTML={{ __html: P[name] }}
    />
  )
}
