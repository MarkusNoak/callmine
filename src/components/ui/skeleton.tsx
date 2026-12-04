/** Platshållare medan en sida laddas: svagt skimrande ytor i sidans form. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`skel block ${className}`} aria-hidden />
}

export function PageSkeleton({ variant = 'page' }: { variant?: 'page' | 'lead' }) {
  return (
    <div className="space-y-6" role="status" aria-label="Laddar">
      <div className="space-y-3 pt-2">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-12 w-[min(420px,80%)]" />
        <Skeleton className="h-3.5 w-[min(300px,60%)]" />
      </div>
      {variant === 'lead' ? (
        <>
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
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card space-y-3 p-6">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-8 w-32" />
              </div>
            ))}
          </div>
          <div className="card space-y-3 p-6">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-3.5 flex-1" />
                <Skeleton className="h-3.5 w-20" />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
