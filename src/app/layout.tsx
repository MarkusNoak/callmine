import type { Metadata } from 'next'
import { Fx } from '@/components/fx'
import './globals.css'

export const metadata: Metadata = {
  title: 'Callmine',
  description: 'Hitta affärerna i samtalen som redan är ringda.',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="sv" className="antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600&family=Geist+Mono:wght@400&display=swap"
        />
      </head>
      <body className="font-sans">
        <Fx />
        {children}
      </body>
    </html>
  )
}
