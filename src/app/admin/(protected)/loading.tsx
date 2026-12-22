export default function AdminLoading() {
  return (
    <div className="flex flex-col gap-5 animate-pulse" aria-busy="true">
      <div className="space-y-2">
        <div className="h-3 w-20 rounded-full bg-church-ice" />
        <div className="h-7 w-44 rounded-lg bg-slate-200/80" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
          >
            <div className="h-10 w-10 rounded-xl bg-church-ice" />
            <div className="mt-3 h-7 w-16 rounded-md bg-slate-200/80" />
            <div className="mt-2 h-3 w-24 rounded-full bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-20 rounded-2xl border border-slate-200 bg-white p-4"
          >
            <div className="h-4 w-40 rounded-md bg-slate-200/70" />
            <div className="mt-2.5 h-3 w-28 rounded-full bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}
