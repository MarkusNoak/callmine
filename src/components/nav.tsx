'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense } from 'react'
import { Mark } from './ui/mark'

const TABS = [
  { href: '/', label: 'Översikt' },
  { href: '/ringlista', label: 'Ringlista' },
  { href: '/agenter', label: 'Agenter' },
  { href: '/integrationer', label: 'Integrationer' },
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
          className="relative px-1 py-1 text-[14px] whitespace-nowrap text-muted transition-colors hover:text-ink aria-[current=page]:text-ink aria-[current=page]:after:absolute aria-[current=page]:after:inset-x-1 aria-[current=page]:after:-bottom-[3px] aria-[current=page]:after:h-px aria-[current=page]:after:bg-gold"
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
      <div className="mx-auto grid h-16 max-w-[1200px] px-4 sm:px-6 grid-cols-[1fr_auto] items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
        <Link href="/" className="flex items-center gap-2.5 text-[17px] tracking-[-0.02em]">
          <Mark className="size-6" />
          Callmine
        </Link>
        <Tabs className="hidden gap-6 md:flex" />
        <div className="flex items-center justify-end gap-3">
          {badge}
          <Link href="/ladda-upp" className="btn btn-ghost">
            Ladda upp
          </Link>
        </div>
      </div>
      <Tabs className="mx-auto flex max-w-[1200px] gap-5 overflow-x-auto px-4 pb-3 sm:px-6 md:hidden" />
    </header>
  )
}
