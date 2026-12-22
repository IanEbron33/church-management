"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  HandCoins,
  Layers,
  Loader2,
  UserPlus,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  formatDisplayDate,
  formatPaymentMethod,
  formatPeso,
} from "@/lib/utils/format";

interface DashboardStats {
  activeMembers: number;
  totalMembers: number;
  groups: number;
  totalGiving: number;
  latestAttendance: { count: number; title: string } | null;
  recentGiving: Array<{
    id: string;
    giving_date: string;
    donor_name: string;
    amount: number;
    payment_method: string;
  }>;
}

export default function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats>({
    activeMembers: 0,
    totalMembers: 0,
    groups: 0,
    totalGiving: 0,
    latestAttendance: null,
    recentGiving: [],
  });

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      try {
        const [
          { data: members },
          { count: groupCount },
          { data: giving },
          { data: services },
        ] = await Promise.all([
          supabase.from("members").select("status"),
          supabase.from("groups").select("id", { count: "exact", head: true }),
          supabase
            .from("giving_records")
            .select("id, giving_date, donor_name, amount, payment_method")
            .order("giving_date", { ascending: false })
            .order("created_at", { ascending: false }),
          supabase
            .from("services")
            .select("id, title, service_date")
            .order("service_date", { ascending: false })
            .limit(1),
        ]);

        let latestAttendance: DashboardStats["latestAttendance"] = null;
        if (services && services[0]) {
          const { count } = await supabase
            .from("attendance")
            .select("id", { count: "exact", head: true })
            .eq("service_id", services[0].id)
            .eq("status", "present");
          latestAttendance = {
            count: count ?? 0,
            title: services[0].title,
          };
        }

        const totalMembers = members?.length ?? 0;
        const activeMembers =
          members?.filter((m) => m.status === "active").length ?? 0;
        const totalGiving = (giving ?? []).reduce(
          (sum, row) => sum + Number(row.amount || 0),
          0
        );

        setStats({
          activeMembers,
          totalMembers,
          groups: groupCount ?? 0,
          totalGiving,
          latestAttendance,
          recentGiving: (giving ?? []).slice(0, 5),
        });
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-church-sky">
          Overview
        </p>
        <h1 className="text-xl font-bold tracking-tight text-church-navy sm:text-2xl">
          Admin Dashboard
        </h1>
      </div>

      {/* KPI Cards */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-6 w-6 animate-spin text-church-sky" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-church-ice text-church-sky">
                <Users className="h-5 w-5" />
              </div>
              <p className="mt-3 text-2xl font-bold text-church-navy">
                {stats.activeMembers}
              </p>
              <p className="text-xs font-medium text-slate-500">
                Active Members ({stats.totalMembers} total)
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-church-ice text-church-sky">
                <Layers className="h-5 w-5" />
              </div>
              <p className="mt-3 text-2xl font-bold text-church-navy">
                {stats.groups}
              </p>
              <p className="text-xs font-medium text-slate-500">
                Groups &amp; Ministries
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-church-ice text-church-sky">
                <HandCoins className="h-5 w-5" />
              </div>
              <p className="mt-3 truncate text-xl font-bold text-church-navy sm:text-2xl">
                {formatPeso(stats.totalGiving)}
              </p>
              <p className="text-xs font-medium text-slate-500">Total Giving</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-church-ice text-church-sky">
                <CalendarCheck className="h-5 w-5" />
              </div>
              <p className="mt-3 text-2xl font-bold text-church-navy">
                {stats.latestAttendance ? stats.latestAttendance.count : 0}
              </p>
              <p className="truncate text-xs font-medium text-slate-500">
                {stats.latestAttendance
                  ? stats.latestAttendance.title
                  : "Latest Attendance"}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link
              href="/admin/members"
              className="flex min-h-[60px] items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 transition-colors hover:border-church-sky hover:bg-church-ice/40"
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-church-navy">
                <UserPlus className="h-5 w-5 text-church-sky" />
                Add Member
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>

            <Link
              href="/admin/attendance"
              className="flex min-h-[60px] items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 transition-colors hover:border-church-sky hover:bg-church-ice/40"
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-church-navy">
                <CalendarCheck className="h-5 w-5 text-church-sky" />
                Take Attendance
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>

            <Link
              href="/admin/giving"
              className="flex min-h-[60px] items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 transition-colors hover:border-church-sky hover:bg-church-ice/40"
            >
              <span className="flex items-center gap-3 text-sm font-semibold text-church-navy">
                <HandCoins className="h-5 w-5 text-church-sky" />
                Record Giving
              </span>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </Link>
          </div>

          {/* Recent Giving */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-church-navy">
                Recent Giving
              </h2>
              <Link
                href="/admin/giving"
                className="text-xs font-semibold text-church-sky hover:text-church-sky-dark"
              >
                View all
              </Link>
            </div>

            {stats.recentGiving.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">
                No giving records yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {stats.recentGiving.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-church-navy">
                        {item.donor_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDisplayDate(item.giving_date)} &middot;{" "}
                        {formatPaymentMethod(item.payment_method)}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-church-navy">
                      {formatPeso(Number(item.amount))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
