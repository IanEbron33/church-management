"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Layers, Search, Users } from "lucide-react";
import type { PublicGroup } from "@/types/landing";

interface GroupsSectionProps {
  groups: PublicGroup[];
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function GroupsSection({ groups }: GroupsSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedIds, setExpandedIds] = useState<string[]>([]);

  const toggleGroup = (id: string) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const filteredGroups = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return groups;

    return groups.filter((group) => {
      const matchesGroup =
        group.name.toLowerCase().includes(query) ||
        (group.description ?? "").toLowerCase().includes(query) ||
        (group.leaderName ?? "").toLowerCase().includes(query);
      const matchesMember = group.members.some((member) =>
        member.fullName.toLowerCase().includes(query)
      );
      return matchesGroup || matchesMember;
    });
  }, [groups, searchQuery]);

  return (
    <section
      id="groups"
      className="mx-auto w-full max-w-5xl px-4 pb-16 pt-12 sm:px-6 sm:pb-24 sm:pt-16"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-church-sky">
            Directory
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-church-navy sm:text-2xl">
            Groups &amp; Ministries
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Browse fellowship groups and see the members serving in each ministry.
          </p>
        </div>

        {/* Search bar (shown when groups exist) */}
        {groups.length > 0 && (
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search group or member..."
              aria-label="Search group or member"
              className="min-h-[42px] w-full rounded-full border border-slate-200 bg-white pl-10 pr-4 text-sm text-church-navy placeholder:text-slate-400 transition-colors focus:border-church-sky focus:outline-none focus:ring-2 focus:ring-church-sky/20"
            />
          </div>
        )}
      </div>

      {/* Empty state when no groups have been added yet */}
      {groups.length === 0 ? (
        <div className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-church-ice/40 px-6 py-14 text-center sm:py-16">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-church-sky shadow-xs ring-1 ring-church-ice-border">
            <Layers className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-church-navy">
            No groups added yet
          </h3>
          <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-500">
            Ministries and their member lists will appear here once added by the church admin.
          </p>
        </div>
      ) : filteredGroups.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 px-6 py-10 text-center">
          <p className="text-sm font-medium text-church-navy">
            No matching groups or members found
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try searching with a different keyword.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:mt-8 sm:gap-4 md:grid-cols-2">
          {filteredGroups.map((group) => {
            const isExpanded =
              expandedIds.includes(group.id) || searchQuery.trim().length > 0;

            return (
              <div
                key={group.id}
                className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white transition-shadow hover:shadow-xs"
              >
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isExpanded}
                  className="flex w-full min-h-[68px] items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-church-ice/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-church-sky sm:px-5"
                >
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-church-navy">
                      {group.name}
                    </h3>
                    {group.leaderName ? (
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        Leader: {group.leaderName}
                      </p>
                    ) : group.description ? (
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {group.description}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-church-ice px-2.5 py-1 text-xs font-medium text-church-navy">
                      <Users className="h-3.5 w-3.5 text-church-sky" aria-hidden="true" />
                      {group.members.length}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                        isExpanded ? "rotate-180 text-church-navy" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                    isExpanded
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3 sm:px-5 sm:py-4">
                      {group.members.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          No members assigned to this group yet.
                        </p>
                      ) : (
                        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {group.members.map((member) => (
                            <li
                              key={member.id}
                              className="flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-white px-3 py-2 transition-colors hover:border-church-ice-border"
                            >
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-church-ice text-xs font-semibold text-church-navy">
                                {getInitials(member.fullName)}
                              </span>
                              <span className="truncate text-sm font-medium text-church-navy">
                                {member.fullName}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
