import Image from "next/image";
import { ArrowDown, MapPin } from "lucide-react";
import type { ChurchProfile } from "@/types/landing";

interface HeroProps {
  profile: ChurchProfile;
}

export function Hero({ profile }: HeroProps) {
  return (
    <section
      id="overview"
      className="relative flex min-h-[440px] w-full items-center justify-center overflow-hidden bg-church-navy sm:min-h-[500px] lg:min-h-[540px]"
    >
      {/* Full-width sanctuary background image */}
      <Image
        src={profile.heroImageUrl}
        alt={`${profile.churchName} sanctuary`}
        fill
        priority
        sizes="100vw"
        className="object-cover object-center"
      />

      {/* Deep navy gradient overlay aligned with logo for crisp readability */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-church-navy/80 via-church-navy/70 to-church-navy-dark/90"
        aria-hidden="true"
      />

      {/* Soft sky-blue ambient glow for subtle depth */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-church-sky/20 blur-3xl sm:h-80 sm:w-96"
        aria-hidden="true"
      />

      {/* Foreground content */}
      <div className="animate-fade-up relative z-10 mx-auto flex w-full max-w-3xl flex-col items-center px-5 pb-20 pt-14 text-center sm:px-6 sm:pb-24 sm:pt-16">
        <div className="relative mb-5 h-20 w-20 overflow-hidden rounded-full border-2 border-white/80 bg-white shadow-lg ring-4 ring-church-sky/30 sm:h-24 sm:w-24">
          <Image
            src={profile.logoUrl}
            alt={`${profile.churchName} logo`}
            fill
            priority
            sizes="(max-width: 640px) 80px, 96px"
            className="object-cover"
          />
        </div>

        <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-sky-100 backdrop-blur-xs sm:text-sm">
          <MapPin className="h-3.5 w-3.5 text-church-sky" aria-hidden="true" />
          <span>{profile.address}</span>
        </p>

        <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
          {profile.churchName}
        </h1>

        <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-200 sm:mt-4 sm:text-base lg:text-lg">
          &ldquo;{profile.tagline}&rdquo;
        </p>

        <div className="mt-7 flex w-full flex-col items-center justify-center gap-3 sm:mt-8 sm:w-auto sm:flex-row">
          <a
            href="#groups"
            className="inline-flex min-h-[44px] w-full max-w-xs items-center justify-center gap-2 rounded-full bg-church-sky px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-church-sky-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-church-navy sm:w-auto"
          >
            <span>Explore Groups</span>
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
