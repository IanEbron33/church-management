import { Users, Layers } from "lucide-react";

interface StatsStripProps {
  activeMemberCount: number;
  groupCount: number;
}

export function StatsStrip({ activeMemberCount, groupCount }: StatsStripProps) {
  return (
    <section
      aria-label="Church summary"
      className="animate-fade-up relative z-20 mx-auto -mt-12 w-full max-w-3xl px-4 sm:-mt-14 sm:px-6"
      style={{ animationDelay: "120ms" }}
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        {/* Active Members Card */}
        <div className="flex flex-col items-center rounded-2xl border border-slate-200/90 bg-white px-4 py-5 text-center shadow-sm sm:flex-row sm:items-center sm:gap-4 sm:px-6 sm:py-6 sm:text-left">
          <div className="mb-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-church-ice text-church-sky sm:mb-0 sm:h-12 sm:w-12">
            <Users className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-bold tracking-tight text-church-navy sm:text-3xl">
              {activeMemberCount}
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-500 sm:text-sm">
              Active Members
            </p>
          </div>
        </div>

        {/* Groups / Ministries Card */}
        <div className="flex flex-col items-center rounded-2xl border border-slate-200/90 bg-white px-4 py-5 text-center shadow-sm sm:flex-row sm:items-center sm:gap-4 sm:px-6 sm:py-6 sm:text-left">
          <div className="mb-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-church-ice text-church-sky sm:mb-0 sm:h-12 sm:w-12">
            <Layers className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-2xl font-bold tracking-tight text-church-navy sm:text-3xl">
              {groupCount}
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-500 sm:text-sm">
              Groups &amp; Ministries
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
