import Link from 'next/link'
import { Mark } from '@/components/ui/mark'

/** Ram för inloggning, nytt konto och inbjudningar: bara märket och ett kort. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-[85vh] max-w-[440px] flex-col justify-center px-4 py-16">
      <Link href="/start" className="mb-8 flex items-center gap-2.5 self-start text-[15px]">
        <Mark className="size-6" />
        Callmine
      </Link>
      {children}
    </main>
  )
}
