/** Platshållare medan en sida laddas: svagt pulserande ytor i sidans form. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`skel block ${className}`} aria-hidden />
}

type Variant = 'page' | 'lead' | 'overview' | 'list' | 'results' | 'coach' | 'customers' | 'integrations' | 'profile'

/** Sidhuvudet: etikett, rubrik på två rader och ingress, som PageHead. */
function Head() {
  return (
    <div className="page-head space-y-4 pt-4 pb-4 max-sm:pt-1 max-sm:pb-2">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-11 w-[min(560px,90%)]" />
      <Skeleton className="h-11 w-[min(320px,60%)]" />
      <Skeleton className="h-3.5 w-[min(440px,80%)]" />
    </div>
  )
}

/** Ett listkort med rubrikrad och rader som ringlistan. */
function ListCard({ rows = 4 }: { rows?: number }) {
  return (
    <div className="card overflow-hidden">
      <div className="card-head">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-14" />
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-t border-line px-6 py-4">
          <Skeleton className="size-8 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-[min(220px,60%)]" />
            <Skeleton className="h-3 w-[min(160px,40%)]" />
          </div>
          <Skeleton className="hidden h-3.5 w-20 sm:block" />
          <Skeleton className="h-8 w-16 rounded-full" />
        </div>
      ))}
    </div>
  )
}

function HeroCard({ tall = false }: { tall?: boolean }) {
  return (
    <div className={`card card-pad sm:p-10 ${tall ? 'min-h-[360px]' : ''}`}>
      <Skeleton className="h-3 w-32" />
      <Skeleton className="mt-6 h-16 w-[min(420px,85%)] sm:h-20" />
      <Skeleton className="mt-6 h-3.5 w-[min(360px,70%)]" />
    </div>
  )
}

function StatCards() {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="card card-pad space-y-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-28" />
          <Skeleton className="h-3 w-full" />
        </div>
      ))}
    </div>
  )
}

/**
 * Skelett per sida, i samma form som den riktiga layouten så att inget hoppar
 * när innehållet kommer. Pulsen står still med prefers-reduced-motion.
 */
export function PageSkeleton({ variant = 'page' }: { variant?: Variant }) {
  return (
    <div className="page-stack" role="status" aria-label="Laddar">
      {variant === 'overview' ? (
        <>
          <HeroCard tall />
          <ListCard rows={3} />
          <ListCard rows={4} />
        </>
      ) : variant === 'lead' ? (
        <>
          <Head />
          <div className="aurora px-6 py-7 sm:px-10">
            <Skeleton className="h-3 w-52" />
            <Skeleton className="mt-3 h-6 w-80" />
            <Skeleton className="mt-8 h-40 w-full" />
          </div>
          <div className="grid gap-6 lg:grid-cols-[7fr_5fr]">
            <div className="card space-y-4 p-6">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
            <div className="card space-y-3 p-6">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-28 w-full" />
            </div>
          </div>
        </>
      ) : variant === 'list' ? (
        <>
          <Head />
          <div className="card grid min-h-[420px] gap-6 card-pad lg:grid-cols-[1fr_300px]">
            <Skeleton className="mx-auto aspect-square w-[min(380px,100%)] rounded-full" />
            <div className="space-y-4">
              <Skeleton className="h-3 w-36" />
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-5/6" />
            </div>
          </div>
          <ListCard rows={4} />
        </>
      ) : variant === 'results' ? (
        <>
          <Head />
          <HeroCard />
          <div className="card card-pad">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="mt-6 h-14 w-64" />
            <Skeleton className="mt-8 h-56 w-full" />
          </div>
        </>
      ) : variant === 'coach' ? (
        <>
          <Head />
          <StatCards />
          <div className="grid gap-6 lg:grid-cols-[7fr_5fr]">
            <ListCard rows={3} />
            <div className="card card-pad space-y-3">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-7 w-56" />
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          </div>
        </>
      ) : variant === 'customers' ? (
        <>
          <Head />
          <ListCard rows={6} />
        </>
      ) : variant === 'integrations' ? (
        <>
          <Head />
          <div className="card h-[360px]" />
          <div className="grid gap-6 md:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="card card-pad space-y-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-10 rounded-[var(--radius-md)]" />
                  <Skeleton className="h-5 w-28" />
                </div>
                {[0, 1, 2, 3].map((j) => (
                  <Skeleton key={j} className="h-9 w-full" />
                ))}
              </div>
            ))}
          </div>
        </>
      ) : variant === 'profile' ? (
        <>
          <Head />
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="space-y-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="card card-pad space-y-4">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-3 w-3/4" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ))}
            </div>
            <div className="card card-pad hidden h-48 lg:block">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-4 h-10 w-full rounded-full" />
            </div>
          </div>
        </>
      ) : (
        <>
          <Head />
          <StatCards />
          <ListCard rows={5} />
        </>
      )}
    </div>
  )
}
