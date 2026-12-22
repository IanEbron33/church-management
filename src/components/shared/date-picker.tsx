"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { formatDisplayDate, getTodayDateInput } from "@/lib/utils/format";

interface DatePickerProps {
  id?: string;
  value: string; // YYYY-MM-DD or ""
  onChange: (value: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  /** Shows a wider year range (e.g. 1920 to current year) for birthdays */
  yearMode?: "birthday" | "general";
}

interface PopoverPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function parseYmd(
  value: string
): { year: number; month: number; day: number } | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.slice(0, 10));
  if (!match) return null;
  return {
    year: Number(match[1]),
    month: Number(match[2]) - 1,
    day: Number(match[3]),
  };
}

function toYmd(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = "Select date",
  allowClear = false,
  yearMode = "general",
}: DatePickerProps) {
  const today = useMemo(() => parseYmd(getTodayDateInput())!, []);
  const selected = useMemo(() => parseYmd(value), [value]);

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [viewYear, setViewYear] = useState(selected?.year ?? today.year);
  const [viewMonth, setViewMonth] = useState(selected?.month ?? today.month);
  const [pos, setPos] = useState<PopoverPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 8;
    const popoverWidth = Math.min(Math.max(rect.width, 280), window.innerWidth - 24);
    const left = Math.min(
      Math.max(12, rect.left),
      window.innerWidth - popoverWidth - 12
    );
    const spaceBelow = window.innerHeight - rect.bottom - gap - 12;
    const spaceAbove = rect.top - gap - 12;
    const openUpward = spaceBelow < 340 && spaceAbove > spaceBelow;

    if (openUpward) {
      setPos({
        left,
        width: popoverWidth,
        bottom: window.innerHeight - rect.top + gap,
      });
    } else {
      setPos({
        left,
        width: popoverWidth,
        top: rect.bottom + gap,
      });
    }
  };

  useEffect(() => {
    if (!open) return;
    const target = parseYmd(value) ?? today;
    setViewYear(target.year);
    setViewMonth(target.month);
    updatePosition();

    const handleOutside = (event: MouseEvent) => {
      const targetNode = event.target as Node;
      if (
        triggerRef.current?.contains(targetNode) ||
        popoverRef.current?.contains(targetNode)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const handleReposition = () => updatePosition();

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, value, today]);

  const years = useMemo(() => {
    const start = yearMode === "birthday" ? 1920 : today.year - 10;
    const end = yearMode === "birthday" ? today.year : today.year + 5;
    const list: number[] = [];
    for (let y = end; y >= start; y -= 1) {
      list.push(y);
    }
    return list;
  }, [today.year, yearMode]);

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; ymd: string | null }> = [];

    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ day: null, ymd: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({ day: d, ymd: toYmd(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const todayYmd = toYmd(today.year, today.month, today.day);

  return (
    <div className="relative w-full">
      <div className="flex items-center">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-church-sky/25 ${
            open
              ? "border-church-sky ring-2 ring-church-sky/20"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Calendar className="h-4 w-4 shrink-0 text-church-sky" />
            <span
              className={`truncate ${
                value ? "font-medium text-church-navy" : "text-slate-400"
              }`}
            >
              {value ? formatDisplayDate(value) : placeholder}
            </span>
          </span>
        </button>

        {allowClear && value && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Clear date"
            className="absolute right-2.5 flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-church-navy"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open &&
        mounted &&
        pos &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Calendar picker"
            style={{
              position: "fixed",
              left: pos.left,
              width: pos.width,
              top: pos.top,
              bottom: pos.bottom,
            }}
            className="animate-scale-in z-[120] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl"
          >
            {/* Month / Year Navigation */}
            <div className="mb-3 flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Previous month"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-church-navy hover:bg-church-ice"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
                <select
                  aria-label="Select month"
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  className="h-8 rounded-lg border border-slate-200 bg-church-ice/60 px-2 text-xs font-semibold text-church-navy focus:border-church-sky focus:outline-none"
                >
                  {MONTH_NAMES.map((m, idx) => (
                    <option key={m} value={idx}>
                      {m.slice(0, 3)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Select year"
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  className="h-8 rounded-lg border border-slate-200 bg-church-ice/60 px-2 text-xs font-semibold text-church-navy focus:border-church-sky focus:outline-none"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={nextMonth}
                aria-label="Next month"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-church-navy hover:bg-church-ice"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {/* Weekday Labels */}
            <div className="mb-1 grid grid-cols-7 text-center">
              {WEEKDAYS.map((day) => (
                <span
                  key={day}
                  className="py-1 text-[11px] font-semibold text-slate-400"
                >
                  {day}
                </span>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-0.5">
              {calendarDays.map((cell, idx) => {
                if (!cell.day || !cell.ymd) {
                  return <div key={`empty-${idx}`} className="h-9" />;
                }
                const isSelected = cell.ymd === value;
                const isToday = cell.ymd === todayYmd;

                return (
                  <button
                    key={cell.ymd}
                    type="button"
                    onClick={() => {
                      onChange(cell.ymd!);
                      setOpen(false);
                    }}
                    className={`flex h-9 w-full items-center justify-center rounded-xl text-xs font-medium transition-colors ${
                      isSelected
                        ? "bg-church-navy font-semibold text-white shadow-xs"
                        : isToday
                        ? "bg-church-ice font-semibold text-church-sky ring-1 ring-church-sky/40"
                        : "text-church-navy hover:bg-church-ice"
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            {/* Quick Actions */}
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
              <button
                type="button"
                onClick={() => {
                  onChange(todayYmd);
                  setOpen(false);
                }}
                className="rounded-lg px-2.5 py-1 text-xs font-semibold text-church-sky hover:bg-church-ice"
              >
                Today
              </button>

              <div className="flex items-center gap-1">
                {allowClear && value && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange("");
                      setOpen(false);
                    }}
                    className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100"
                >
                  Close
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
