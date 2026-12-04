import type { Metadata } from 'next'
import Link from 'next/link'
import './globals.css'

export const metadata: Metadata = {
  title: 'Callmine',
  description: 'Hitta missade affärer i samtal som redan är ringda.',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="sv" className="h-full antialiased">
      <body className="min-h-full bg-stone-50 text-stone-900">
        <header className="border-b border-stone-200 bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
            <Link href="/" className="text-lg font-semibold tracking-tight">
              Callmine
            </Link>
            <span className="text-sm text-stone-500">
              Missade affärer i samtal som redan är ringda
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
      </body>
    </html>
  )
}
