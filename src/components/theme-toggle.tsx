'use client'

import { useSyncExternalStore } from 'react'

type Theme = 'dark' | 'light'

const KEY = 'callmine:theme'

// Temat bor på <html> (satt före första målningen av skriptet i layouten), så det är källan.
const read = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  // Byter man tema i en annan flik följer den här med.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return
    document.documentElement.dataset.theme = e.newValue === 'light' ? 'light' : 'dark'
  }
  window.addEventListener('storage', onStorage)
  return () => {
    observer.disconnect()
    window.removeEventListener('storage', onStorage)
  }
}

/** Växlar mellan mörkt och ljust tema och minns valet i webbläsaren. */
export function ThemeToggle({ className = '' }: { className?: string }) {
  // Servern vet inte valet; den visar mörkt och klienten rättar efter hydreringen.
  const theme = useSyncExternalStore(subscribe, read, () => 'dark' as Theme)
  const next: Theme = theme === 'light' ? 'dark' : 'light'

  function toggle() {
    const root = document.documentElement
    // En kort övergång när man byter, men inte vid sidladdning.
    root.classList.add('theme-switching')
    root.dataset.theme = next
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // Privat läge kan neka lagring; temat gäller då bara den här sidan.
    }
    window.setTimeout(() => root.classList.remove('theme-switching'), 400)
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={next === 'light' ? 'Byt till ljust tema' : 'Byt till mörkt tema'}
      title={next === 'light' ? 'Ljust tema' : 'Mörkt tema'}
      className={`theme-toggle inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-chip text-muted shadow-[var(--shadow-chip)] transition-colors hover:text-ink ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="size-[15px]"
        aria-hidden
      >
        {theme === 'light' ? (
          // Månen: tryck för att gå tillbaka till mörkt.
          <path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
          </>
        )}
      </svg>
    </button>
  )
}
