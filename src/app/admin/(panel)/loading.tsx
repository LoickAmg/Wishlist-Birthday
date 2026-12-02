export default function Loading() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Chargement">
      <div className="h-12 w-56 animate-pulse bg-nuit" />
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="cut h-20 animate-pulse bg-nuit/70" />
      ))}
    </div>
  );
}
