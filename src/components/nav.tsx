'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense } from 'react'
import { ThemeToggle } from './theme-toggle'
import { Icon } from './ui/icons'
import { Mark } from './ui/mark'

// Fyra flikar för det man gör varje dag. Resten ligger under Mer.
const TABS = [
  { href: '/', label: 'Översikt' },
  { href: '/ringlista', label: 'Ringlista' },
  { href: '/resultat', label: 'Resultat' },
  { href: '/coach', label: 'Coach' },
]

const MORE = [
  { href: '/kunder', label: 'Kunder', hint: 'Varje kund över tid' },
  { href: '/prospektering', label: 'Prospektering', hint: 'Nya bolag att ringa' },
  { href: '/agenter', label: 'Agenter', hint: 'Vad AI:n gjort' },
  { href: '/automationer', label: 'Automationer', hint: 'Regler och luckor' },
  { href: '/veckans-affar', label: 'Veckans affär', hint: 'Dela en vinst' },
  { href: '/tv', label: 'TV-läge', hint: 'För säljgolvet' },
  { href: '/profil', label: 'Verksamhetsprofil', hint: 'Produkter och tonläge' },
  { href: '/integrationer', label: 'Integrationer', hint: 'CRM, telefoni, Slack' },
]

const isActive = (href: string, path: string | null) =>
  path != null &&
  (href === '/' ? path === '/' : path.startsWith(href) || (href === '/ringlista' && path.startsWith('/calls')))

function TabLinks({ path, className }: { path: string | null; className: string }) {
  return (
    <nav aria-label="Avsnitt" className={className}>
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={isActive(tab.href, path) ? 'page' : undefined}
          className="relative rounded-full px-3.5 py-1.5 max-sm:px-2.5 max-[360px]:px-1.5 max-[360px]:text-[12.5px] text-[13.5px] whitespace-nowrap text-muted transition-colors hover:text-ink aria-[current=page]:bg-white/[0.08] aria-[current=page]:text-ink aria-[current=page]:shadow-[inset_0_0_0_1px_rgb(255_255_255/.1),0_0_20px_-6px_rgb(233_216_166/.5)] aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-4 aria-[current=page]:after:-bottom-px aria-[current=page]:after:h-px aria-[current=page]:after:bg-gradient-to-r aria-[current=page]:after:from-transparent aria-[current=page]:after:via-gold-soft aria-[current=page]:after:to-transparent"
        >
          {tab.label}
        </Link>
      ))}
      <MoreMenu path={path} />
    </nav>
  )
}

/** Allt som inte är vardag. En <details>, så att den fungerar även utan React. */
function MoreMenu({ path }: { path: string | null }) {
  const active = MORE.some((m) => path?.startsWith(m.href))
  return (
    <details className="nav-more relative" data-menu>
      <summary
        aria-current={active ? 'page' : undefined}
        className="flex cursor-pointer list-none items-center gap-1 rounded-full px-3.5 py-1.5 max-sm:px-2.5 max-[360px]:px-1.5 max-[360px]:text-[12.5px] text-[13.5px] whitespace-nowrap text-muted transition-colors hover:text-ink aria-[current=page]:text-ink [&::-webkit-details-marker]:hidden"
      >
        Mer
        <svg viewBox="0 0 10 6" className="size-2.5 opacity-60" aria-hidden>
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </summary>
      <div className="nav-more-panel">
        {MORE.map((m) => (
          <Link key={m.href} href={m.href} aria-current={path?.startsWith(m.href) ? 'page' : undefined}>
            <span>{m.label}</span>
            <small>{m.hint}</small>
          </Link>
        ))}
      </div>
    </details>
  )
}

function ActiveTabs(props: { className: string }) {
  return <TabLinks path={usePathname()} {...props} />
}

/** Flikarna markerar aktiv sida; utan adressen (vid förrendering) visas de omarkerade. */
function Tabs(props: { className: string }) {
  return (
    <Suspense fallback={<TabLinks path={null} {...props} />}>
      <ActiveTabs {...props} />
    </Suspense>
  )
}

export function Nav({ badge, account }: { badge?: React.ReactNode; account?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line/60 bg-paper/70 backdrop-blur-xl">
      <div className="mx-auto grid h-16 max-w-[1200px] px-4 sm:px-6 grid-cols-[1fr_auto] items-center gap-4 lg:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="flex items-center gap-2.5 text-[17px] tracking-[-0.02em]">
          <Mark className="size-6" />
          Callmine
        </Link>
        <Tabs className="hidden gap-1 rounded-full bg-white/[0.03] p-1 shadow-[inset_0_0_0_1px_rgb(255_255_255/.06)] lg:flex" />
        <div className="flex items-center justify-end gap-3">
          {badge}
          <ThemeToggle />
          {account}
          {/* Säljarens ringläge, för telefonen. På större skärmar räcker ringlistan. */}
          <Link href="/ring" className="nav-ring btn lg:hidden" aria-label="Ringläge">
            <Icon name="phone" className="size-3.5" />
            Ring
          </Link>
          <Link href="/ladda-upp" className="btn btn-ghost">
            Ladda upp
          </Link>
        </div>
      </div>
      <Tabs className="mx-auto flex max-w-[1200px] justify-between px-2 pb-3 max-[360px]:px-1 sm:justify-start sm:gap-1 sm:px-6 lg:hidden" />
    </header>
  )
}
