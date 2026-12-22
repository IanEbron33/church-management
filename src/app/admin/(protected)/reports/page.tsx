"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { GivingPurpose, GivingRecord, Member } from "@/types/database";
import { DatePicker } from "@/components/shared/date-picker";
import { useToast } from "@/components/shared/toast";
import { exportReportToExcel } from "@/lib/utils/export-excel";
import {
  downloadCsv,
  formatDisplayDate,
  formatPaymentMethod,
  formatPeso,
} from "@/lib/utils/format";

export default function ReportsPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [exportingExcel, setExportingExcel] = useState(false);

  const [churchName, setChurchName] = useState("Family Christian Fellowship");
  const [churchAddress, setChurchAddress] = useState(
    "Brgy. Payao, Catbalogan City"
  );
  const [giving, setGiving] = useState<GivingRecord[]>([]);
  const [purposes, setPurposes] = useState<GivingPurpose[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [totalGroups, setTotalGroups] = useState(0);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      setLoading(true);
      try {
        const [
          { data: settings },
          { data: gRows },
          { data: pRows },
          { data: mRows },
          { count: gCount },
        ] = await Promise.all([
          supabase
            .from("church_settings")
            .select("church_name, address")
            .limit(1)
            .maybeSingle(),
          supabase
            .from("giving_records")
            .select("*")
            .order("giving_date", { ascending: false }),
          supabase.from("giving_purposes").select("*"),
          supabase.from("members").select("*").order("full_name"),
          supabase.from("groups").select("id", { count: "exact", head: true }),
        ]);

        if (settings) {
          setChurchName(settings.church_name);
          setChurchAddress(settings.address);
        }
        setGiving(gRows ?? []);
        setPurposes(pRows ?? []);
        setMembers(mRows ?? []);
        setTotalGroups(gCount ?? 0);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const totalMembers = members.length;
  const activeMembers = useMemo(
    () => members.filter((m) => m.status === "active").length,
    [members]
  );

  const purposeName = (id: string | null) =>
    id ? purposes.find((p) => p.id === id)?.name ?? "Other" : "Other";

  const filteredGiving = useMemo(() => {
    return giving.filter((r) => {
      if (dateFrom && r.giving_date < dateFrom) return false;
      if (dateTo && r.giving_date > dateTo) return false;
      return true;
    });
  }, [giving, dateFrom, dateTo]);

  const totalGiving = useMemo(
    () => filteredGiving.reduce((sum, r) => sum + Number(r.amount || 0), 0),
    [filteredGiving]
  );

  const byPurpose = useMemo(() => {
    const map = new Map<string, number>();
    filteredGiving.forEach((r) => {
      const label = r.purpose_id
        ? purposes.find((p) => p.id === r.purpose_id)?.name ?? "Other"
        : "Other";
      map.set(label, (map.get(label) ?? 0) + Number(r.amount || 0));
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredGiving, purposes]);

  const byMethod = useMemo(() => {
    const map = new Map<string, number>();
    filteredGiving.forEach((r) => {
      const label = formatPaymentMethod(r.payment_method);
      map.set(label, (map.get(label) ?? 0) + Number(r.amount || 0));
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredGiving]);

  const handleExportCsv = () => {
    downloadCsv(
      `giving-report-${dateFrom || "all"}-${dateTo || "all"}.csv`,
      filteredGiving.map((r) => ({
        Date: formatDisplayDate(r.giving_date),
        Donor: r.donor_name,
        Purpose: purposeName(r.purpose_id),
        Amount_PHP: Number(r.amount).toFixed(2),
        Method: formatPaymentMethod(r.payment_method),
        Reference: r.reference_number ?? "",
        Notes: r.notes ?? "",
      }))
    );
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      await exportReportToExcel({
        churchName,
        address: churchAddress,
        dateFrom,
        dateTo,
        activeMembers,
        totalMembers,
        totalGroups,
        givingRecords: filteredGiving,
        purposes,
        members,
      });
      showToast("Excel report downloaded!", "success");
    } catch {
      showToast("Could not generate Excel file. Please try again.", "error");
    } finally {
      setExportingExcel(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-church-sky">
            Analytics
          </p>
          <h1 className="text-xl font-bold tracking-tight text-church-navy sm:text-2xl">
            Reports
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredGiving.length === 0}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-church-navy hover:bg-church-ice disabled:opacity-50 sm:flex-initial sm:text-sm"
          >
            <Download className="h-4 w-4 text-church-sky" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading || exportingExcel}
            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-full bg-church-navy px-4 text-xs font-semibold text-white hover:bg-church-navy-dark disabled:opacity-60 sm:flex-initial sm:text-sm"
          >
            {exportingExcel ? (
              <Loader2 className="h-4 w-4 animate-spin text-church-sky" />
            ) : (
              <FileSpreadsheet className="h-4 w-4 text-church-sky" />
            )}
            <span>{exportingExcel ? "Exporting..." : "Export Excel"}</span>
          </button>
        </div>
      </div>

      {/* Date Range Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="report-from"
            className="mb-1.5 block text-xs font-medium text-slate-500"
          >
            From Date
          </label>
          <DatePicker
            id="report-from"
            value={dateFrom}
            onChange={setDateFrom}
            placeholder="Start date"
            allowClear
          />
        </div>
        <div>
          <label
            htmlFor="report-to"
            className="mb-1.5 block text-xs font-medium text-slate-500"
          >
            To Date
          </label>
          <DatePicker
            id="report-to"
            value={dateTo}
            onChange={setDateTo}
            placeholder="End date"
            allowClear
          />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-6 w-6 animate-spin text-church-sky" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Giving</p>
              <p className="mt-1 text-xl font-bold text-church-navy">
                {formatPeso(totalGiving)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Active / Total Members</p>
              <p className="mt-1 text-xl font-bold text-church-navy">
                {activeMembers} / {totalMembers}
              </p>
            </div>
            <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 sm:col-span-1">
              <p className="text-xs text-slate-500">Total Groups</p>
              <p className="mt-1 text-xl font-bold text-church-navy">
                {totalGroups}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-church-navy">
                Giving by Purpose
              </h2>
              {byPurpose.length === 0 ? (
                <p className="py-6 text-xs text-slate-400">No records found.</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {byPurpose.map(([label, total]) => (
                    <li
                      key={label}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <span className="text-slate-600">{label}</span>
                      <span className="font-semibold text-church-navy">
                        {formatPeso(total)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-church-navy">
                Giving by Payment Method
              </h2>
              {byMethod.length === 0 ? (
                <p className="py-6 text-xs text-slate-400">No records found.</p>
              ) : (
                <ul className="mt-3 divide-y divide-slate-100">
                  {byMethod.map(([label, total]) => (
                    <li
                      key={label}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <span className="text-slate-600">{label}</span>
                      <span className="font-semibold text-church-navy">
                        {formatPeso(total)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
