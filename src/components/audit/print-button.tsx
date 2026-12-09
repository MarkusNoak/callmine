'use client'

/** Skriver ut rapporten. Utskriftsmallen i audit.css ger en ljus A4 utan meny, så att den också kan sparas som PDF. */
export function PrintButton({ className = 'btn btn-ghost' }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.print()}>
      Skriv ut / Spara som PDF
    </button>
  )
}
