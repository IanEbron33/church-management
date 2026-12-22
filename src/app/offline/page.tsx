"use client";

import Image from "next/image";
import Link from "next/link";
import { RefreshCw, WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-church-ice/60 px-4 py-12 text-center">
      <div className="animate-fade-up w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="relative mx-auto mb-4 h-16 w-16 overflow-hidden rounded-full border border-church-ice-border bg-white shadow-xs">
          <Image
            src="/images/church-logo.jpg"
            alt="Family Christian Fellowship logo"
            fill
            sizes="64px"
            className="object-cover"
          />
        </div>

        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-church-ice px-3 py-1 text-xs font-medium text-church-navy">
          <WifiOff className="h-3.5 w-3.5 text-church-sky" />
          <span>No Internet Connection</span>
        </div>

        <h1 className="mt-3 text-xl font-bold tracking-tight text-church-navy">
          You&apos;re offline
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          Please check your mobile data or Wi-Fi connection and try again.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-5 text-sm font-semibold text-white hover:bg-church-navy-dark"
          >
            <RefreshCw className="h-4 w-4 text-church-sky" />
            <span>Try Again</span>
          </button>
          <Link
            href="/"
            className="inline-flex min-h-[42px] w-full items-center justify-center rounded-full border border-slate-200 bg-white px-5 text-sm font-medium text-church-navy hover:bg-church-ice"
          >
            Go to Homepage
          </Link>
        </div>
      </div>
    </main>
  );
}
