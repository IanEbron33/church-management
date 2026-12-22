"use client";

import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

interface AccordionItemProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  badge?: string | number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}

/**
 * Reusable smooth-expanding accordion card (CSS grid-rows animation).
 */
export function AccordionItem({
  title,
  description,
  icon,
  badge,
  open,
  onToggle,
  children,
}: AccordionItemProps) {
  return (
    <div
      className={`overflow-hidden rounded-2xl border bg-white transition-colors duration-200 ${
        open ? "border-church-ice-border shadow-xs" : "border-slate-200"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full min-h-[68px] items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-church-ice/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-church-sky sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-3">
          {icon && (
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${
                open
                  ? "bg-church-navy text-church-sky"
                  : "bg-church-ice text-church-sky"
              }`}
            >
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-church-navy sm:text-base">
              {title}
            </p>
            {description && (
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {description}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {badge !== undefined && (
            <span className="rounded-full bg-church-ice px-2.5 py-0.5 text-xs font-semibold text-church-navy">
              {badge}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform duration-300 ${
              open ? "rotate-180 text-church-sky" : ""
            }`}
            aria-hidden="true"
          />
        </div>
      </button>

      {/* Smooth height expansion via CSS grid-template-rows */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div className="border-t border-slate-100 px-4 py-5 sm:px-5">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
