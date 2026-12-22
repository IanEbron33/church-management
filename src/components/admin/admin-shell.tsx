"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  CalendarCheck,
  HandCoins,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useToast } from "@/components/shared/toast";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/members", label: "Members", icon: Users },
  { href: "/admin/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/admin/giving", label: "Giving", icon: HandCoins },
  { href: "/admin/groups", label: "Groups", icon: Layers },
  { href: "/admin/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

const MOBILE_BOTTOM_ITEMS = [
  NAV_ITEMS[0], // Dashboard
  NAV_ITEMS[1], // Members
  NAV_ITEMS[2], // Attendance
  NAV_ITEMS[3], // Giving
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      setLogoutOpen(false);
      showToast("Signed out successfully.", "info");
      router.replace("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-dvh bg-slate-50/70">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-church-ice-border">
            <Image
              src="/images/church-logo.jpg"
              alt="FCF logo"
              fill
              sizes="36px"
              className="object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-church-navy">
              FCF Admin
            </p>
            <p className="truncate text-[11px] text-slate-400">Management</p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-3">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                  active
                    ? "bg-church-navy text-white shadow-xs"
                    : "text-slate-600 hover:bg-church-ice hover:text-church-navy"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? "text-church-sky" : "text-slate-400"}`}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className="flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-md lg:hidden">
          <Link href="/admin" className="flex items-center gap-2">
            <div className="relative h-8 w-8 overflow-hidden rounded-full border border-church-ice-border">
              <Image
                src="/images/church-logo.jpg"
                alt="FCF logo"
                fill
                sizes="32px"
                className="object-cover"
              />
            </div>
            <span className="text-sm font-bold text-church-navy">
              FCF Admin
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="flex h-10 w-10 items-center justify-center rounded-full text-church-navy hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        {/* Page Content */}
        <main
          key={pathname}
          className="animate-fade-up mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10 lg:pt-7"
        >
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Admin navigation"
          className="fixed bottom-0 left-0 right-0 z-30 flex border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md lg:hidden"
        >
          {MOBILE_BOTTOM_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex min-h-[58px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active ? "text-church-navy" : "text-slate-400"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? "text-church-sky" : ""}`}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div
          className="animate-fade-in fixed inset-0 z-50 flex justify-end bg-church-navy-dark/50 backdrop-blur-[2px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="animate-slide-in-right flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-100 px-4">
              <span className="text-sm font-bold text-church-navy">
                Admin Menu
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex flex-1 flex-col gap-1 p-3">
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const active = isActive(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium ${
                      active
                        ? "bg-church-navy text-white"
                        : "text-slate-600 hover:bg-church-ice"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${active ? "text-church-sky" : "text-slate-400"}`}
                    />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-slate-100 p-3">
              <Link
                href="/"
                className="mb-1 flex min-h-[42px] items-center justify-center rounded-xl border border-slate-200 text-sm font-medium text-church-navy"
              >
                View Public Page
              </Link>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setLogoutOpen(true);
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleLogout}
        title="Sign out"
        message="Are you sure you want to sign out of the Admin Portal?"
        confirmLabel="Sign Out"
        loading={loggingOut}
      />
    </div>
  );
}
