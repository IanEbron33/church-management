import { ExternalLink, MapPin, Navigation } from "lucide-react";
import type { ChurchProfile } from "@/types/landing";

interface LocationSectionProps {
  profile: ChurchProfile;
}

export function LocationSection({ profile }: LocationSectionProps) {
  const query = encodeURIComponent(
    `${profile.churchName}, ${profile.address}`
  );
  const embedUrl = `https://maps.google.com/maps?q=${query}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;

  return (
    <section
      id="location"
      className="border-t border-slate-100 bg-church-ice/40"
    >
      <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-church-sky">
            Visit Us
          </p>
          <h2 className="text-xl font-bold tracking-tight text-church-navy sm:text-2xl">
            Location &amp; Map
          </h2>
          <p className="text-sm text-slate-500">
            Find us and join our fellowship in person.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs md:mt-8 md:grid-cols-5 md:gap-0">
          {/* Interactive Map (lazy-loaded for fast initial paint) */}
          <div className="relative h-[280px] w-full overflow-hidden bg-church-ice sm:h-[320px] md:col-span-3 md:h-[340px]">
            <iframe
              title={`Map showing ${profile.churchName} at ${profile.address}`}
              src={embedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="block h-full w-full border-0"
              allowFullScreen
            />
          </div>

          {/* Address & Directions Card */}
          <div className="flex flex-col justify-between gap-5 p-5 sm:p-6 md:col-span-2 md:border-l md:border-slate-100">
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-church-ice text-church-sky">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Church Address
                  </p>
                  <p className="mt-1 text-sm font-semibold text-church-navy sm:text-base">
                    {profile.churchName}
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-slate-600">
                    {profile.address}
                  </p>
                </div>
              </div>

              {profile.seniorPastor.trim().length > 0 && (
                <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    Senior Pastor
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-church-navy">
                    {profile.seniorPastor}
                  </p>
                </div>
              )}
            </div>

            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-church-navy-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-church-sky focus-visible:ring-offset-2"
            >
              <Navigation className="h-4 w-4 text-church-sky" aria-hidden="true" />
              <span>Open in Google Maps</span>
              <ExternalLink className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
