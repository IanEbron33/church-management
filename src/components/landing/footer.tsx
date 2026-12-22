import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import type { ChurchProfile } from "@/types/landing";

interface FooterProps {
  profile: ChurchProfile;
}

export function Footer({ profile }: FooterProps) {
  return (
    <footer className="border-t border-slate-200 bg-church-navy text-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-12">
        <div className="flex items-start gap-3.5">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border border-white/25 bg-white">
            <Image
              src={profile.logoUrl}
              alt={`${profile.churchName} logo`}
              fill
              sizes="44px"
              className="object-cover"
            />
          </div>
          <div>
            <p className="text-sm font-semibold text-white sm:text-base">
              {profile.churchName}
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-church-sky" aria-hidden="true" />
              <span>{profile.address}</span>
            </p>
            {profile.seniorPastor.trim().length > 0 && (
              <p className="mt-1 text-xs text-slate-300">
                Senior Pastor: {profile.seniorPastor}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-400 sm:flex-col sm:items-end sm:gap-2 sm:border-t-0 sm:pt-0">
          <Link
            href="/admin/login"
            className="font-medium text-sky-300 transition-colors hover:text-white"
          >
            Admin Portal
          </Link>
          <p>&copy; {new Date().getFullYear()} {profile.churchName}</p>
        </div>
      </div>
    </footer>
  );
}
