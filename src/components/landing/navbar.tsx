import Image from "next/image";
import Link from "next/link";
import { Lock } from "lucide-react";

interface NavbarProps {
  churchName: string;
  logoUrl: string;
}

export function Navbar({ churchName, logoUrl }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Brand */}
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-church-sky focus-visible:ring-offset-2 rounded-lg"
        >
          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-church-ice-border bg-white shadow-xs">
            <Image
              src={logoUrl}
              alt={`${churchName} logo`}
              fill
              sizes="36px"
              className="object-cover"
              priority
            />
          </div>
          <span className="truncate text-sm font-semibold tracking-tight text-church-navy sm:text-base">
            {churchName}
          </span>
        </Link>

        {/* Actions */}
        <nav className="flex shrink-0 items-center gap-2 sm:gap-5">
          <a
            href="#overview"
            className="hidden text-sm font-medium text-slate-600 transition-colors hover:text-church-navy sm:inline-block"
          >
            Overview
          </a>
          <a
            href="#groups"
            className="hidden text-sm font-medium text-slate-600 transition-colors hover:text-church-navy sm:inline-block"
          >
            Groups
          </a>
          <a
            href="#location"
            className="hidden text-sm font-medium text-slate-600 transition-colors hover:text-church-navy sm:inline-block"
          >
            Location
          </a>
          <Link
            href="/admin/login"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-church-navy px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors hover:bg-church-navy-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-church-sky focus-visible:ring-offset-2 sm:px-4 sm:text-sm"
          >
            <Lock className="h-3.5 w-3.5 text-church-sky" aria-hidden="true" />
            <span>Admin</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
