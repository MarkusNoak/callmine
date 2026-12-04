/** Callmines märke: en svart rundel med en ljudvåg som blir en uppåtpil. */
export function Mark({ className = 'size-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="10" fill="#f2f1ee" />
      <path
        d="M7 18.5h3l2.2-5 3.3 9 3.1-11 2.4 7H25"
        fill="none"
        stroke="#06070a"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25" cy="18.5" r="1.6" fill="#d4a63a" />
    </svg>
  )
}

/** Initialer i en rund bricka, för säljare. */
export function Avatar({ name, className = 'size-7 text-[10.5px]' }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-medium ${className.includes('bg-') ? '' : 'bg-chip text-muted'} ${className}`}
    >
      {initials}
    </span>
  )
}
