'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense } from 'react'
import { ThemeToggle } from './theme-toggle'
import { Icon } from './ui/icons'
import { Mark } from './ui/mark'

const TABS = [
  { href: '/', label: 'Översikt' },
  { href: '/ringlista', label: 'Ringlista' },
  { href: '/prospektering', label: 'Prospektering' },
  { href: '/resultat', label: 'Resultat' },
  { href: '/coach', label: 'Coach' },
  { href: '/agenter', label: 'Agenter' },
  { href: '/automationer', label: 'Automationer' },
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
          className="relative rounded-full px-3.5 py-1.5 text-[13.5px] whitespace-nowrap text-muted transition-colors hover:text-ink aria-[current=page]:bg-white/[0.08] aria-[current=page]:text-ink aria-[current=page]:shadow-[inset_0_0_0_1px_rgb(255_255_255/.1),0_0_20px_-6px_rgb(233_216_166/.5)] aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-4 aria-[current=page]:after:-bottom-px aria-[current=page]:after:h-px aria-[current=page]:after:bg-gradient-to-r aria-[current=page]:after:from-transparent aria-[current=page]:after:via-gold-soft aria-[current=page]:after:to-transparent"
        >
          {tab.label}
        </Link>
      ))}
    </nav>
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

export function Nav({ badge }: { badge?: React.ReactNode }) {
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
          <Link href="/kunder" className="hidden text-[13px] text-muted transition-colors hover:text-ink xl:inline">
            Kunder
          </Link>
          <Link href="/profil" className="hidden text-[13px] text-muted transition-colors hover:text-ink xl:inline">
            Profil
          </Link>
          <Link href="/integrationer" className="hidden text-[13px] text-muted transition-colors hover:text-ink xl:inline">
            Integrationer
          </Link>
          <ThemeToggle />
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
      <Tabs className="mx-auto flex max-w-[1200px] gap-1 overflow-x-auto px-4 pb-3 sm:px-6 lg:hidden" />
    </header>
  )
}
