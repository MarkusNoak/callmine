export default function NotFound() {
  return (
    <div className="card card-pad mx-auto mt-24 max-w-[480px] text-center">
      <p className="micro">Delad rapport</p>
      <h1 className="h-card mt-3">Länken fungerar inte längre</h1>
      <p className="mt-2 text-[14px] text-muted">
        Rapporten kan ha tagits bort eller delningen stängts av. Be den som skickade länken om en ny.
      </p>
    </div>
  )
}
