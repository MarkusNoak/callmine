'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Suspense } from 'react'

const TABS = [
  { href: '/', label: 'Översikt' },
  { href: '/ringlista', label: 'Ringlista' },
  { href: '/agenter', label: 'Agenter' },
  { href: '/integrationer', label: 'Integrationer' },
]

const isActive = (href: string, path: string | null) =>
  path != null &&
  (href === '/' ? path === '/' : path.startsWith(href) || (href === '/ringlista' && path.startsWith('/calls')))

function TabLinks({ path, className, linkClass }: { path: string | null; className: string; linkClass: string }) {
  return (
    <nav aria-label="Avsnitt" className={className}>
      {TABS.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={isActive(tab.href, path) ? 'page' : undefined}
          className={`rounded-full px-3.5 py-1.5 text-[13px] whitespace-nowrap text-muted transition-colors hover:text-ink aria-[current=page]:bg-white aria-[current=page]:text-ink aria-[current=page]:shadow-chip ${linkClass}`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}

function ActiveTabs(props: { className: string; linkClass: string }) {
  return <TabLinks path={usePathname()} {...props} />
}

/** Flikarna markerar aktiv sida; utan adressen (vid förrendering) visas de omarkerade. */
function Tabs(props: { className: string; linkClass: string }) {
  return (
    <Suspense fallback={<TabLinks path={null} {...props} />}>
      <ActiveTabs {...props} />
    </Suspense>
  )
}

export function Nav({ badge }: { badge?: React.ReactNode }) {
  return (
    <>
      <header className="card sticky top-3 z-20 flex items-center justify-between gap-4 rounded-2xl py-2 pr-2 pl-4">
        <Link href="/" className="flex items-center gap-2.5 text-[15px] font-medium tracking-tight">
          <span className="size-5 rounded-md bg-gradient-to-br from-accent to-[#a06bff]" aria-hidden />
          Callmine
        </Link>
        <Tabs className="hidden gap-0.5 md:flex" linkClass="" />
        <div className="flex items-center gap-3">
          {badge}
          <Link href="/ladda-upp" className="btn">
            Ladda upp
          </Link>
        </div>
      </header>
      <Tabs className="mt-3 flex gap-1 overflow-x-auto md:hidden" linkClass="" />
    </>
  )
}
