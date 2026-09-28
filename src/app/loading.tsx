export default function Loading() {
  return (
    <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8" aria-live="polite" aria-busy="true">
      <div className="h-7 w-40 animate-pulse rounded bg-stone-200" />
      <div className="mt-5 h-14 max-w-2xl animate-pulse rounded bg-stone-200" />
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {[1, 2, 3].map((item) => <div className="h-52 animate-pulse rounded-2xl bg-stone-200" key={item} />)}
      </div>
      <span className="sr-only">Loading VanScholar</span>
    </section>
  );
}
