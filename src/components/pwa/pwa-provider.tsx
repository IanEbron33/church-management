"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "fcf-pwa-install-dismissed";

export function PwaProvider() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    // Register service worker in production & supported browsers
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore registration errors in unsupported contexts
      });
    }

    // Don't prompt if already installed in standalone mode
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;

    if (isStandalone) return;

    const wasDismissed = window.localStorage.getItem(DISMISS_KEY) === "1";
    if (wasDismissed) return;

    setDismissed(false);

    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    // Detect iOS Safari (no beforeinstallprompt event)
    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    if (isIos && isSafari) {
      setShowIosHint(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setDeferredPrompt(null);
    setShowIosHint(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage failures
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (outcome === "accepted") {
      handleDismiss();
    }
  };

  if (dismissed || (!deferredPrompt && !showIosHint)) return null;

  return (
    <div
      role="region"
      aria-label="Install app"
      className="animate-toast-in fixed bottom-4 left-4 right-4 z-[90] mx-auto max-w-sm rounded-2xl border border-church-ice-border bg-white p-3.5 shadow-xl sm:bottom-6 sm:left-auto sm:right-6"
    >
      <div className="flex items-start gap-3">
        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-church-ice-border bg-white">
          <Image
            src="/icons/icon-192.png"
            alt="FCF Church app icon"
            fill
            sizes="40px"
            className="object-cover"
          />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-church-navy">
            Install FCF App
          </p>
          {deferredPrompt ? (
            <p className="mt-0.5 text-xs text-slate-500">
              Add to your home screen for faster access.
            </p>
          ) : (
            <p className="mt-0.5 inline-flex flex-wrap items-center gap-1 text-xs text-slate-500">
              <span>Tap</span>
              <Share className="inline h-3.5 w-3.5 text-church-sky" />
              <span>then &ldquo;Add to Home Screen&rdquo;.</span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install banner"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-church-navy"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {deferredPrompt && (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={handleDismiss}
            className="min-h-[38px] flex-1 rounded-full border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            Not now
          </button>
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-church-navy text-xs font-semibold text-white hover:bg-church-navy-dark"
          >
            <Download className="h-3.5 w-3.5 text-church-sky" />
            <span>Install</span>
          </button>
        </div>
      )}
    </div>
  );
}
