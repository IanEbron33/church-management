"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CalendarCheck,
  Check,
  CheckCircle2,
  Cloud,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
  UserX,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  AttendanceStatus,
  Member,
  ServiceSession,
  ServiceType,
} from "@/types/database";
import { formatDisplayDate, getTodayDateInput } from "@/lib/utils/format";
import { Modal } from "@/components/shared/modal";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DatePicker } from "@/components/shared/date-picker";
import { CustomSelect } from "@/components/shared/custom-select";
import { FormField, inputClassName } from "@/components/shared/form-field";
import { useToast } from "@/components/shared/toast";

type FilterStatus = "all" | "unmarked" | AttendanceStatus;
type SaveState = "idle" | "saving" | "saved" | "error";

export default function AttendancePage() {
  const { showToast } = useToast();
  const [services, setServices] = useState<ServiceSession[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [records, setRecords] = useState<Map<string, AttendanceStatus>>(
    new Map()
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterStatus>("all");
  const [loading, setLoading] = useState(true);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<SaveState>("idle");

  // New session modal
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("Sunday Service");
  const [serviceDate, setServiceDate] = useState(getTodayDateInput());
  const [serviceType, setServiceType] = useState<ServiceType>("sunday");
  const [creating, setCreating] = useState(false);

  // Delete service confirmation state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadBase = useCallback(async () => {
    const supabase = createClient();
    setLoading(true);
    try {
      const [{ data: svcRows }, { data: memberRows }] = await Promise.all([
        supabase
          .from("services")
          .select("*")
          .order("service_date", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase.from("members").select("*"),
      ]);

      const list = svcRows ?? [];
      const sortedMembers = [...(memberRows ?? [])].sort((a, b) =>
        a.full_name.localeCompare(b.full_name, undefined, {
          sensitivity: "base",
        })
      );

      setServices(list);
      setMembers(sortedMembers);
      if (list.length > 0 && !selectedServiceId) {
        setSelectedServiceId(list[0].id);
      }
    } catch {
      showToast("Failed to load attendance data.", "error");
    } finally {
      setLoading(false);
    }
  }, [selectedServiceId, showToast]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (!selectedServiceId) return;
    const loadRecords = async () => {
      setLoadingRecords(true);
      setAutoSaveState("idle");
      try {
        const supabase = createClient();
        const { data } = await supabase
          .from("attendance")
          .select("member_id, status")
          .eq("service_id", selectedServiceId);

        const next = new Map<string, AttendanceStatus>();
        (data ?? []).forEach((row) =>
          next.set(row.member_id, row.status as AttendanceStatus)
        );
        setRecords(next);
      } finally {
        setLoadingRecords(false);
      }
    };
    loadRecords();
  }, [selectedServiceId]);

  const handleCreateService = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("services")
        .insert({
          title: title.trim(),
          service_date: serviceDate,
          service_type: serviceType,
        })
        .select("*")
        .single();
      if (error) throw error;

      setServices((prev) => [data, ...prev]);
      setSelectedServiceId(data.id);
      setModalOpen(false);
      showToast("Service session created.", "success");
    } catch {
      showToast("Could not create service session.", "error");
    } finally {
      setCreating(false);
    }
  };

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) ?? null,
    [services, selectedServiceId]
  );

  const handleDeleteService = async () => {
    if (!selectedService) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("services")
        .delete()
        .eq("id", selectedService.id);
      if (error) throw error;

      const remaining = services.filter((s) => s.id !== selectedService.id);
      setServices(remaining);
      setSelectedServiceId(remaining[0]?.id ?? "");
      setRecords(new Map());
      setDeleteOpen(false);
      showToast("Attendance record deleted.", "info");
    } catch {
      showToast("Could not delete attendance record.", "error");
    } finally {
      setDeleting(false);
    }
  };

  // Auto-save a single member's status immediately
  const persistRows = async (
    payload: Array<{
      service_id: string;
      member_id: string;
      status: AttendanceStatus;
    }>
  ) => {
    if (payload.length === 0) return;
    setAutoSaveState("saving");
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("attendance")
        .upsert(payload, { onConflict: "service_id,member_id" });
      if (error) throw error;
      setAutoSaveState("saved");
    } catch {
      setAutoSaveState("error");
      showToast("Auto-save failed. Tap Save Attendance to retry.", "error");
    }
  };

  const setStatusFor = (memberId: string, status: AttendanceStatus) => {
    setRecords((prev) => {
      const next = new Map(prev);
      next.set(memberId, status);
      return next;
    });
    if (selectedServiceId) {
      void persistRows([
        { service_id: selectedServiceId, member_id: memberId, status },
      ]);
    }
  };

  const markAllPresent = () => {
    if (!selectedServiceId || members.length === 0) return;
    const next = new Map<string, AttendanceStatus>();
    const payload = members.map((m) => {
      next.set(m.id, "present");
      return {
        service_id: selectedServiceId,
        member_id: m.id,
        status: "present" as AttendanceStatus,
      };
    });
    setRecords(next);
    void persistRows(payload);
    showToast("All members marked present.", "success");
  };

  const markRemainingAbsent = () => {
    if (!selectedServiceId || members.length === 0) return;
    const next = new Map(records);
    const payload: Array<{
      service_id: string;
      member_id: string;
      status: AttendanceStatus;
    }> = [];

    members.forEach((m) => {
      if (!next.has(m.id)) {
        next.set(m.id, "absent");
        payload.push({
          service_id: selectedServiceId,
          member_id: m.id,
          status: "absent",
        });
      }
    });

    if (payload.length === 0) {
      showToast("Everyone is already marked.", "info");
      return;
    }

    setRecords(next);
    void persistRows(payload);
    showToast(`Marked ${payload.length} remaining absent.`, "info");
  };

  const handleSaveAttendance = async () => {
    if (!selectedServiceId) return;
    const payload = members
      .filter((m) => records.has(m.id))
      .map((m) => ({
        service_id: selectedServiceId,
        member_id: m.id,
        status: records.get(m.id)!,
      }));

    if (payload.length === 0) {
      showToast("Mark at least one member first.", "info");
      return;
    }

    setSaving(true);
    setAutoSaveState("saving");
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("attendance")
        .upsert(payload, { onConflict: "service_id,member_id" });
      if (error) throw error;

      setAutoSaveState("saved");
      showToast("Attendance saved!", "success");
    } catch {
      setAutoSaveState("error");
      showToast("Failed to save attendance.", "error");
    } finally {
      setSaving(false);
    }
  };

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let excused = 0;

    members.forEach((m) => {
      const st = records.get(m.id);
      if (st === "present") present += 1;
      else if (st === "absent") absent += 1;
      else if (st === "excused") excused += 1;
    });

    const total = members.length;
    const marked = present + absent + excused;
    const unmarked = Math.max(0, total - marked);
    const percent = total > 0 ? Math.round((marked / total) * 100) : 0;

    return { present, absent, excused, unmarked, marked, total, percent };
  }, [members, records]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (q && !m.full_name.toLowerCase().includes(q)) return false;
      const st = records.get(m.id);
      if (filter === "unmarked") return !st;
      if (filter === "all") return true;
      return st === filter;
    });
  }, [members, records, search, filter]);

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-church-sky">
            Check-In
          </p>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-church-navy sm:text-2xl">
              Attendance
            </h1>
            {autoSaveState === "saving" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-church-ice px-2.5 py-0.5 text-[11px] font-medium text-church-sky">
                <Loader2 className="h-3 w-3 animate-spin" />
                Saving...
              </span>
            )}
            {autoSaveState === "saved" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                Auto-saved
              </span>
            )}
            {autoSaveState === "error" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-medium text-red-600">
                <Cloud className="h-3 w-3" />
                Retry save
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setTitle("Sunday Service");
            setServiceDate(getTodayDateInput());
            setServiceType("sunday");
            setModalOpen(true);
          }}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-5 text-sm font-semibold text-white hover:bg-church-navy-dark sm:w-auto"
        >
          <Plus className="h-4 w-4 text-church-sky" />
          <span>New Service</span>
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-6 w-6 animate-spin text-church-sky" />
        </div>
      ) : services.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <CalendarCheck className="h-8 w-8 text-church-sky" />
          <p className="mt-3 text-sm font-semibold text-church-navy">
            No service sessions yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Create a Sunday Service or event to start taking attendance.
          </p>
        </div>
      ) : (
        <>
          {/* Service Selector + Live Summary Strip */}
          <div className="flex flex-col gap-3.5 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:gap-3">
              <div className="flex-1">
                <label
                  htmlFor="service-select"
                  className="mb-1 block text-xs font-medium text-slate-500"
                >
                  Service / Event
                </label>
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <CustomSelect
                      id="service-select"
                      value={selectedServiceId}
                      onChange={setSelectedServiceId}
                      placeholder="Select service..."
                      searchable
                      searchPlaceholder="Search service..."
                      options={services.map((s) => ({
                        value: s.id,
                        label: `${s.title} — ${formatDisplayDate(s.service_date)}`,
                        sublabel:
                          s.service_type === "sunday"
                            ? "Sunday Service"
                            : s.service_type === "midweek"
                            ? "Midweek / Prayer"
                            : "Special Event",
                      }))}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteOpen(true)}
                    disabled={!selectedService}
                    aria-label="Delete attendance session"
                    title="Delete attendance session"
                    className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveAttendance}
                disabled={saving || members.length === 0}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-church-navy px-5 text-sm font-semibold text-white hover:bg-church-navy-dark disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 text-church-sky" />
                )}
                <span>Save Attendance</span>
              </button>
            </div>

            {/* Summary counts */}
            <div className="grid grid-cols-4 gap-2">
              <div className="rounded-xl bg-emerald-50 px-2 py-2 text-center">
                <p className="text-lg font-bold leading-none text-emerald-700">
                  {summary.present}
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700/80">
                  Present
                </p>
              </div>
              <div className="rounded-xl bg-red-50 px-2 py-2 text-center">
                <p className="text-lg font-bold leading-none text-red-600">
                  {summary.absent}
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-red-600/80">
                  Absent
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 px-2 py-2 text-center">
                <p className="text-lg font-bold leading-none text-amber-700">
                  {summary.excused}
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-amber-700/80">
                  Excused
                </p>
              </div>
              <div className="rounded-xl bg-slate-100 px-2 py-2 text-center">
                <p className="text-lg font-bold leading-none text-slate-600">
                  {summary.unmarked}
                </p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Unmarked
                </p>
              </div>
            </div>

            {/* Progress bar */}
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-500">
                <span>
                  {summary.marked} of {summary.total} marked
                </span>
                <span className="font-semibold text-church-navy">
                  {summary.percent}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-church-sky transition-all duration-300"
                  style={{ width: `${summary.percent}%` }}
                />
              </div>
            </div>

            {/* Quick Bulk Actions */}
            {members.length > 0 && (
              <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={markAllPresent}
                  className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/70"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Mark All Present</span>
                </button>
                <button
                  type="button"
                  onClick={markRemainingAbsent}
                  className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <UserX className="h-3.5 w-3.5 text-red-500" />
                  <span>Remaining Absent</span>
                </button>
              </div>
            )}
          </div>

          {/* Search & Filter Chips */}
          <div className="flex flex-col gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search member name (A–Z)..."
                className="min-h-[42px] w-full rounded-full border border-slate-200 bg-white pl-10 pr-4 text-sm text-church-navy focus:border-church-sky focus:outline-none focus:ring-2 focus:ring-church-sky/20"
              />
            </div>

            <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { id: "all", label: `All (${summary.total})` },
                  { id: "unmarked", label: `Unmarked (${summary.unmarked})` },
                  { id: "present", label: `Present (${summary.present})` },
                  { id: "absent", label: `Absent (${summary.absent})` },
                  { id: "excused", label: `Excused (${summary.excused})` },
                ] as Array<{ id: FilterStatus; label: string }>
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter(chip.id)}
                  className={`min-h-[34px] shrink-0 rounded-full px-3 text-xs font-semibold transition-colors ${
                    filter === chip.id
                      ? "bg-church-navy text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-church-ice"
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Member Check-In List (Alphabetical, no avatars) */}
          {loadingRecords ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-church-sky" />
            </div>
          ) : members.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No members yet. Add members first in the Members tab.
            </div>
          ) : filteredMembers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
              No members match this search or filter.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {filteredMembers.map((member) => {
                const current = records.get(member.id);
                return (
                  <div
                    key={member.id}
                    className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <p className="text-sm font-semibold text-church-navy">
                      {member.full_name}
                    </p>
                    <div className="grid grid-cols-3 gap-1.5 sm:w-auto">
                      {(["present", "absent", "excused"] as AttendanceStatus[]).map(
                        (st) => {
                          const active = current === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setStatusFor(member.id, st)}
                              className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold capitalize transition-colors ${
                                active
                                  ? st === "present"
                                    ? "border-emerald-600 bg-emerald-600 text-white"
                                    : st === "absent"
                                    ? "border-red-500 bg-red-500 text-white"
                                    : "border-amber-500 bg-amber-500 text-white"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              }`}
                            >
                              {st}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Service / Event"
      >
        <form onSubmit={handleCreateService} className="flex flex-col gap-4">
          <FormField label="Service Title" htmlFor="svc-title" required>
            <input
              id="svc-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sunday Morning Service"
              className={inputClassName}
              required
            />
          </FormField>
          <FormField label="Date" htmlFor="svc-date" required>
            <DatePicker
              id="svc-date"
              value={serviceDate}
              onChange={setServiceDate}
              placeholder="Select service date"
            />
          </FormField>
          <FormField label="Type" htmlFor="svc-type">
            <CustomSelect
              id="svc-type"
              value={serviceType}
              onChange={(val) => setServiceType(val as ServiceType)}
              options={[
                { value: "sunday", label: "Sunday Service" },
                { value: "midweek", label: "Midweek / Prayer" },
                { value: "special", label: "Special Event" },
              ]}
            />
          </FormField>
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] rounded-full border border-slate-200 px-5 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-church-navy px-6 text-sm font-semibold text-white"
            >
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Create</span>
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteService}
        title="Delete attendance record"
        message={`Delete "${selectedService?.title ?? ""}" (${
          selectedService ? formatDisplayDate(selectedService.service_date) : ""
        }) and all its attendance entries? This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
