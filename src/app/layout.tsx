import type { Metadata, Viewport } from 'next'
import { Fx } from '@/components/fx'
import './globals.css'

const THEME_SCRIPT = `try{var t=localStorage.getItem('callmine:theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`

export const metadata: Metadata = {
  title: 'Callmine',
  description: 'Hitta affärerna i samtalen som redan är ringda.',
}

// Låter sidan gå ut under notch och hemindikator, så att env(safe-area-inset-*) fungerar.
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="sv" className="antialiased" suppressHydrationWarning>
      <head>
        {/* Sätter sparat tema innan sidan målas, så att ljust tema inte blinkar mörkt först. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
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
