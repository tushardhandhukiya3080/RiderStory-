export default function Loading() {
  return (
    <main aria-label="Loading" className="wrap grid gap-5 py-16">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-36 animate-pulse rounded-2xl bg-emerald-50" />
      ))}
    </main>
  );
}
