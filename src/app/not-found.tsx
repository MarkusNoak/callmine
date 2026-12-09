import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="mx-auto mt-24 max-w-[480px] px-6 text-center">
      <p className="micro">404</p>
      <h1 className="h-card mt-3">Sidan finns inte</h1>
      <p className="mt-2 text-[14px] text-muted">Länken kan vara fel eller sidan flyttad.</p>
      <Link href="/" className="btn mt-6 inline-flex">
        Till översikten
      </Link>
    </main>
  )
}
