"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  GitBranch,
  ListTree,
  Pencil,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";

export interface HierarchyMember {
  id: string;
  fullName: string;
  parentMemberId?: string | null;
}

export interface SelectedHierarchyMember {
  member: HierarchyMember;
  isDirect: boolean;
  parentName: string | null;
  subCount: number;
}

interface GroupHierarchyProps {
  groupName: string;
  leaderName?: string | null;
  members: HierarchyMember[];
  /** Compact mode works nicely inside public landing page accordion cards */
  compact?: boolean;
  defaultView?: "tree" | "diagram";
  /** Optional admin callback: tapping a member/sub-member opens the Edit/Move sheet */
  onSelectMember?: (info: SelectedHierarchyMember) => void;
}

interface DirectNode {
  member: HierarchyMember;
  subMembers: HierarchyMember[];
}

export function GroupHierarchy({
  groupName,
  leaderName,
  members,
  compact = false,
  defaultView = "tree",
  onSelectMember,
}: GroupHierarchyProps) {
  const [view, setView] = useState<"tree" | "diagram">(defaultView);
  const [collapsedIds, setCollapsedIds] = useState<string[]>([]);
  const interactive = Boolean(onSelectMember);

  const { directNodes, totalSubMembers } = useMemo(() => {
    const memberIds = new Set(members.map((m) => m.id));
    const sorted = [...members].sort((a, b) =>
      a.fullName.localeCompare(b.fullName, undefined, { sensitivity: "base" })
    );

    const directs: HierarchyMember[] = [];
    const subsByParent = new Map<string, HierarchyMember[]>();

    for (const m of sorted) {
      const parentId = m.parentMemberId;
      // Only nest if the parent exists in this group and is not self
      if (parentId && parentId !== m.id && memberIds.has(parentId)) {
        const list = subsByParent.get(parentId) ?? [];
        list.push(m);
        subsByParent.set(parentId, list);
      } else {
        directs.push(m);
      }
    }

    // Build 2-level tree: Direct Member -> Sub-members
    const nodes: DirectNode[] = directs.map((direct) => ({
      member: direct,
      subMembers: subsByParent.get(direct.id) ?? [],
    }));

    // Handle any rare orphaned chains (if parent was itself a sub-member) by surfacing under directs
    const placedIds = new Set<string>();
    nodes.forEach((n) => {
      placedIds.add(n.member.id);
      n.subMembers.forEach((s) => placedIds.add(s.id));
    });
    for (const m of sorted) {
      if (!placedIds.has(m.id)) {
        nodes.push({ member: m, subMembers: [] });
      }
    }

    const subCount = nodes.reduce((sum, n) => sum + n.subMembers.length, 0);
    return { directNodes: nodes, totalSubMembers: subCount };
  }, [members]);

  const toggleCollapse = (memberId: string) => {
    setCollapsedIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  if (members.length === 0 && !leaderName) {
    return (
      <p className="py-3 text-center text-xs text-slate-500">
        No leader or members assigned to this group yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Header row: summary counts + Tree / Diagram toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200/80">
            <Users className="h-3 w-3 text-church-sky" />
            {directNodes.length} direct
          </span>
          {totalSubMembers > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200/80">
              <GitBranch className="h-3 w-3 text-church-sky" />
              {totalSubMembers} sub
            </span>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Hierarchy view mode"
          className="inline-flex rounded-full border border-slate-200 bg-white p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === "tree"}
            onClick={() => setView("tree")}
            className={`inline-flex min-h-[30px] items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
              view === "tree"
                ? "bg-church-navy text-white"
                : "text-slate-500 hover:text-church-navy"
            }`}
          >
            <ListTree className="h-3.5 w-3.5" />
            <span>Tree</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "diagram"}
            onClick={() => setView("diagram")}
            className={`inline-flex min-h-[30px] items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
              view === "diagram"
                ? "bg-church-navy text-white"
                : "text-slate-500 hover:text-church-navy"
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            <span>Diagram</span>
          </button>
        </div>
      </div>

      {interactive && members.length > 0 && (
        <p className="text-[11px] text-slate-500">
          Tap any member or sub-member to move, add a sub-member, or remove.
        </p>
      )}

      {/* TREE VIEW (Mobile-first) */}
      {view === "tree" ? (
        <div className="animate-fade-in flex flex-col gap-2">
          {/* Leader node */}
          <div className="flex items-center gap-2.5 rounded-xl bg-church-navy px-3.5 py-2.5 text-white shadow-xs">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <ShieldCheck className="h-4 w-4 text-church-sky" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                Group Leader
              </p>
              <p className="truncate text-sm font-semibold">
                {leaderName || "Not assigned yet"}
              </p>
            </div>
          </div>

          {directNodes.length === 0 ? (
            <p className="ml-4 border-l-2 border-church-ice-border py-2 pl-4 text-xs text-slate-500">
              No members assigned yet.
            </p>
          ) : (
            <ul className="relative ml-4 flex flex-col gap-2 pl-4 pt-1">
              {directNodes.map(({ member, subMembers }, idx) => {
                const hasSubs = subMembers.length > 0;
                const isCollapsed = collapsedIds.includes(member.id);
                const isFirst = idx === 0;
                const isLast = idx === directNodes.length - 1;

                return (
                  <li key={member.id} className="relative">
                    {/* Vertical connector segment (stops cleanly at the last item's branch) */}
                    <span
                      aria-hidden="true"
                      className={`absolute -left-4 w-0.5 bg-church-ice-border ${
                        isFirst ? "-top-3" : "-top-2"
                      } ${isLast ? "h-[calc(1.25rem+0.75rem)]" : "-bottom-2"} ${
                        isLast && !isFirst ? "!h-[calc(1.25rem+0.5rem)]" : ""
                      }`}
                    />
                    {/* Horizontal branch connector */}
                    <span
                      aria-hidden="true"
                      className="absolute -left-4 top-5 h-0.5 w-4 bg-church-ice-border"
                    />

                    <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white">
                      <div className="flex min-h-[44px] items-center justify-between gap-2 px-3 py-2">
                        {hasSubs ? (
                          <button
                            type="button"
                            onClick={() => toggleCollapse(member.id)}
                            aria-expanded={!isCollapsed}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-church-ice text-church-sky">
                              <User className="h-3.5 w-3.5" />
                            </span>
                            <span className="truncate text-sm font-semibold text-church-navy">
                              {member.fullName}
                            </span>
                            <span className="shrink-0 rounded-full bg-church-ice px-2 py-0.5 text-[11px] font-semibold text-church-navy">
                              {subMembers.length} sub
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-200 ${
                                isCollapsed ? "" : "rotate-180 text-church-sky"
                              }`}
                            />
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!interactive}
                            onClick={() =>
                              onSelectMember?.({
                                member,
                                isDirect: true,
                                parentName: null,
                                subCount: 0,
                              })
                            }
                            className="flex min-w-0 flex-1 items-center gap-2 text-left disabled:cursor-default"
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-church-ice text-church-sky">
                              <User className="h-3.5 w-3.5" />
                            </span>
                            <span className="truncate text-sm font-medium text-church-navy">
                              {member.fullName}
                            </span>
                          </button>
                        )}

                        {interactive && (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectMember?.({
                                member,
                                isDirect: true,
                                parentName: null,
                                subCount: subMembers.length,
                              })
                            }
                            aria-label={`Edit ${member.fullName}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-church-ice-border bg-church-ice text-church-navy hover:bg-church-ice-border/70"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Sub-members */}
                      {hasSubs && (
                        <div
                          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                            isCollapsed
                              ? "grid-rows-[0fr] opacity-0"
                              : "grid-rows-[1fr] opacity-100"
                          }`}
                        >
                          <div className="overflow-hidden">
                            <ul className="relative ml-6 flex flex-col gap-1.5 pb-2.5 pl-3.5 pr-3 pt-1">
                              {subMembers.map((sub, subIdx) => {
                                const isFirstSub = subIdx === 0;
                                const isLastSub = subIdx === subMembers.length - 1;
                                return (
                                  <li key={sub.id} className="relative">
                                    {/* Vertical sub-branch segment (stops cleanly at last sub-member) */}
                                    <span
                                      aria-hidden="true"
                                      className={`absolute -left-3.5 w-0.5 bg-church-sky/30 ${
                                        isFirstSub ? "-top-1" : "-top-1.5"
                                      } ${isLastSub ? "bottom-1/2" : "-bottom-1.5"}`}
                                    />
                                    <span
                                      aria-hidden="true"
                                      className="absolute -left-3.5 top-1/2 h-0.5 w-3.5 -translate-y-1/2 bg-church-sky/30"
                                    />
                                  <button
                                    type="button"
                                    disabled={!interactive}
                                    onClick={() =>
                                      onSelectMember?.({
                                        member: sub,
                                        isDirect: false,
                                        parentName: member.fullName,
                                        subCount: 0,
                                      })
                                    }
                                    className={`flex w-full items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-left transition-colors disabled:cursor-default ${
                                      interactive
                                        ? "hover:border-church-sky/50 hover:bg-church-ice/60"
                                        : ""
                                    }`}
                                  >
                                    <span className="truncate text-xs font-medium text-church-navy">
                                      {sub.fullName}
                                    </span>
                                    {interactive ? (
                                      <Pencil className="h-3 w-3 shrink-0 text-church-sky" />
                                    ) : (
                                      <span className="shrink-0 text-[10px] font-medium text-slate-400">
                                        Sub
                                      </span>
                                    )}
                                  </button>
                                </li>
                                );
                              })}
                            </ul>
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        /* DIAGRAM VIEW (Horizontal scrollable org-chart) */
        <div
          className={`animate-fade-in no-scrollbar overflow-x-auto rounded-xl border border-slate-200 bg-white p-4 ${
            compact ? "max-h-[420px]" : "min-h-[260px]"
          }`}
        >
          <div className="mx-auto flex min-w-max flex-col items-center">
            {/* Level 0: Group Name Pill */}
            <div className="rounded-full bg-church-ice px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-church-sky ring-1 ring-church-ice-border">
              {groupName}
            </div>
            <div className="h-4 w-0.5 bg-church-sky/40" aria-hidden="true" />

            {/* Level 1: Leader Node */}
            <div className="flex min-w-[168px] flex-col items-center rounded-xl bg-church-navy px-4 py-2.5 text-center text-white shadow-sm">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                <ShieldCheck className="h-3 w-3 text-church-sky" />
                Leader
              </span>
              <span className="mt-0.5 text-sm font-semibold">
                {leaderName || "Unassigned"}
              </span>
            </div>

            {directNodes.length > 0 && (
              <>
                <div className="h-5 w-0.5 bg-church-sky/40" aria-hidden="true" />

                {/* Level 2: Direct Members Row */}
                <div className="relative flex items-start gap-4">
                  {directNodes.map(({ member, subMembers }, idx) => {
                    const isFirst = idx === 0;
                    const isLast = idx === directNodes.length - 1;
                    const onlyOne = directNodes.length === 1;

                    return (
                      <div
                        key={member.id}
                        className="relative flex flex-col items-center pt-4"
                      >
                        {/* Top horizontal connector across siblings */}
                        {!onlyOne && (
                          <span
                            aria-hidden="true"
                            className={`absolute top-0 h-0.5 bg-church-sky/40 ${
                              isFirst
                                ? "left-1/2 -right-2"
                                : isLast
                                ? "-left-2 right-1/2"
                                : "-left-2 -right-2"
                            }`}
                          />
                        )}
                        {/* Vertical drop line to member node */}
                        <span
                          aria-hidden="true"
                          className="absolute top-0 h-4 w-0.5 bg-church-sky/40"
                        />

                        {/* Member Node */}
                        <button
                          type="button"
                          disabled={!interactive}
                          onClick={() =>
                            onSelectMember?.({
                              member,
                              isDirect: true,
                              parentName: null,
                              subCount: subMembers.length,
                            })
                          }
                          className={`flex min-w-[140px] max-w-[164px] flex-col items-center rounded-xl border border-church-ice-border bg-church-ice/60 px-3 py-2 text-center shadow-2xs transition-colors disabled:cursor-default ${
                            interactive
                              ? "cursor-pointer hover:border-church-sky hover:bg-church-ice"
                              : ""
                          }`}
                        >
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-church-sky">
                            <span>Member</span>
                            {interactive && <Pencil className="h-2.5 w-2.5" />}
                          </span>
                          <span className="mt-0.5 text-xs font-semibold text-church-navy">
                            {member.fullName}
                          </span>
                          {subMembers.length > 0 && (
                            <span className="mt-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-church-navy ring-1 ring-church-ice-border">
                              {subMembers.length} sub
                            </span>
                          )}
                        </button>

                        {/* Level 3: Sub-members stacked vertically under parent member */}
                        {subMembers.length > 0 && (
                          <div className="mt-2 flex flex-col items-center">
                            <div
                              className="h-3 w-0.5 bg-slate-300"
                              aria-hidden="true"
                            />
                            <ul className="relative ml-3 flex flex-col gap-1.5 pl-3">
                              {subMembers.map((sub, subIdx) => {
                                const isFirstSub = subIdx === 0;
                                const isLastSub = subIdx === subMembers.length - 1;
                                return (
                                  <li key={sub.id} className="relative">
                                    <span
                                      aria-hidden="true"
                                      className={`absolute -left-3 w-0.5 bg-slate-200 ${
                                        isFirstSub ? "-top-2" : "-top-1.5"
                                      } ${isLastSub ? "bottom-1/2" : "-bottom-1.5"}`}
                                    />
                                    <span
                                      aria-hidden="true"
                                      className="absolute -left-3 top-1/2 h-0.5 w-3 -translate-y-1/2 bg-slate-200"
                                    />
                                  <button
                                    type="button"
                                    disabled={!interactive}
                                    onClick={() =>
                                      onSelectMember?.({
                                        member: sub,
                                        isDirect: false,
                                        parentName: member.fullName,
                                        subCount: 0,
                                      })
                                    }
                                    className={`min-w-[120px] max-w-[152px] rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left transition-colors disabled:cursor-default ${
                                      interactive
                                        ? "cursor-pointer hover:border-church-sky hover:bg-church-ice/60"
                                        : ""
                                    }`}
                                  >
                                    <p className="flex items-center justify-between gap-1 text-[10px] font-medium text-slate-400">
                                      <span>Sub-member</span>
                                      {interactive && (
                                        <Pencil className="h-2.5 w-2.5 text-church-sky" />
                                      )}
                                    </p>
                                    <p className="truncate text-xs font-medium text-church-navy">
                                      {sub.fullName}
                                    </p>
                                  </button>
                                </li>
                                );
                              })}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
          {directNodes.length > 2 && (
            <p className="mt-4 text-center text-[10px] text-slate-400">
              Swipe horizontally to view the full diagram
            </p>
          )}
        </div>
      )}
    </div>
  );
}
