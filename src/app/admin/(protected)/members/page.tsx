"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { revalidatePublicHomepage } from "@/app/actions/revalidate";
import type { Group, Member, MemberStatus } from "@/types/database";
import { formatDisplayDate, getInitials } from "@/lib/utils/format";
import { Modal } from "@/components/shared/modal";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { WizardForm, type WizardStep } from "@/components/shared/wizard-form";
import { DatePicker } from "@/components/shared/date-picker";
import { CustomSelect } from "@/components/shared/custom-select";
import {
  FormField,
  inputClassName,
  textareaClassName,
} from "@/components/shared/form-field";
import { useToast } from "@/components/shared/toast";

interface MemberWithGroups extends Member {
  groupIds: string[];
}

const STATUS_BADGE: Record<MemberStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  visitor: "bg-sky-50 text-sky-700 border-sky-200",
  inactive: "bg-slate-100 text-slate-600 border-slate-200",
};

export default function MembersPage() {
  const { showToast } = useToast();
  const [members, setMembers] = useState<MemberWithGroups[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | MemberStatus>("all");

  // Modal / Wizard state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<MemberWithGroups | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  // Form fields
  const [fullName, setFullName] = useState("");
  const [birthday, setBirthday] = useState("");
  const [gender, setGender] = useState("");
  const [address, setAddress] = useState("");
  const [status, setStatus] = useState<MemberStatus>("active");
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [nameError, setNameError] = useState("");

  // Delete confirm state
  const [deleteTarget, setDeleteTarget] = useState<MemberWithGroups | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    setLoading(true);
    try {
      const [{ data: memberRows }, { data: groupRows }, { data: links }] =
        await Promise.all([
          supabase
            .from("members")
            .select("*")
            .order("created_at", { ascending: false }),
          supabase.from("groups").select("*").order("name"),
          supabase.from("group_members").select("group_id, member_id"),
        ]);

      const groupMap = new Map<string, string[]>();
      (links ?? []).forEach((link) => {
        const list = groupMap.get(link.member_id) ?? [];
        list.push(link.group_id);
        groupMap.set(link.member_id, list);
      });

      setGroups(groupRows ?? []);
      setMembers(
        (memberRows ?? []).map((row) => ({
          ...row,
          groupIds: groupMap.get(row.id) ?? [],
        }))
      );
    } catch {
      showToast("Failed to load members.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openAddModal = () => {
    setEditingMember(null);
    setFullName("");
    setBirthday("");
    setGender("");
    setAddress("");
    setStatus("active");
    setSelectedGroupIds([]);
    setNameError("");
    setModalOpen(true);
  };

  const openEditModal = (member: MemberWithGroups) => {
    setEditingMember(member);
    setFullName(member.full_name);
    setBirthday(member.birthday ?? "");
    setGender(member.gender ?? "");
    setAddress(member.address ?? "");
    setStatus(member.status);
    setSelectedGroupIds(member.groupIds);
    setNameError("");
    setModalOpen(true);
  };

  const toggleGroupSelection = (groupId: string) => {
    setSelectedGroupIds((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId]
    );
  };

  const handleSave = async () => {
    if (!fullName.trim()) {
      setNameError("Full name is required.");
      return;
    }

    setSubmitting(true);
    const supabase = createClient();
    try {
      const payload = {
        full_name: fullName.trim(),
        birthday: birthday || null,
        gender: gender || null,
        address: address.trim() || null,
        status,
      };

      let memberId = editingMember?.id;

      if (editingMember) {
        const { error } = await supabase
          .from("members")
          .update(payload)
          .eq("id", editingMember.id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("members")
          .insert(payload)
          .select("id")
          .single();
        if (error) throw error;
        memberId = data.id;
      }

      if (memberId) {
        // Preserve existing parent_member_id links when editing a member
        const { data: existingLinks } = await supabase
          .from("group_members")
          .select("group_id")
          .eq("member_id", memberId);

        const existingGroupIds = new Set(
          (existingLinks ?? []).map((l) => l.group_id)
        );
        const nextGroupIds = new Set(selectedGroupIds);

        const toRemove = [...existingGroupIds].filter(
          (id) => !nextGroupIds.has(id)
        );
        const toAdd = selectedGroupIds.filter(
          (id) => !existingGroupIds.has(id)
        );

        if (toRemove.length > 0) {
          await supabase
            .from("group_members")
            .delete()
            .eq("member_id", memberId)
            .in("group_id", toRemove);
        }

        if (toAdd.length > 0) {
          const { error: linkError } = await supabase
            .from("group_members")
            .insert(
              toAdd.map((groupId) => ({
                group_id: groupId,
                member_id: memberId,
              }))
            );
          if (linkError) throw linkError;
        }
      }

      setModalOpen(false);
      showToast(
        editingMember
          ? "Member updated successfully."
          : "Member added successfully.",
        "success"
      );
      await loadData();
      void revalidatePublicHomepage();
    } catch {
      showToast("Could not save member. Please try again.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("members")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;

      setDeleteTarget(null);
      showToast("Member removed.", "info");
      await loadData();
      void revalidatePublicHomepage();
    } catch {
      showToast("Could not delete member.", "error");
    } finally {
      setDeleting(false);
    }
  };

  const groupNameById = useMemo(() => {
    const map = new Map<string, string>();
    groups.forEach((g) => map.set(g.id, g.name));
    return map;
  }, [groups]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      const matchesStatus =
        statusFilter === "all" || m.status === statusFilter;
      const matchesQuery =
        !q ||
        m.full_name.toLowerCase().includes(q) ||
        (m.address ?? "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [members, search, statusFilter]);

  const wizardSteps: WizardStep[] = [
    {
      id: "personal",
      title: "Personal Info",
      description: "Enter the member's basic personal details.",
      validate: () => {
        if (!fullName.trim()) {
          setNameError("Full name is required.");
          return false;
        }
        setNameError("");
        return true;
      },
      content: (
        <>
          <FormField
            label="Full Name"
            htmlFor="member-name"
            required
            error={nameError}
          >
            <input
              id="member-name"
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (nameError) setNameError("");
              }}
              placeholder="e.g. Juan Dela Cruz"
              className={inputClassName}
            />
          </FormField>

          <FormField label="Birthday" htmlFor="member-birthday">
            <DatePicker
              id="member-birthday"
              value={birthday}
              onChange={setBirthday}
              placeholder="Select birthday"
              allowClear
              yearMode="birthday"
            />
          </FormField>

          <FormField label="Gender" htmlFor="member-gender">
            <CustomSelect
              id="member-gender"
              value={gender}
              onChange={setGender}
              placeholder="Select gender"
              options={[
                { value: "Male", label: "Male" },
                { value: "Female", label: "Female" },
                { value: "Prefer not to say", label: "Prefer not to say" },
              ]}
            />
          </FormField>
        </>
      ),
    },
    {
      id: "address-status",
      title: "Address & Status",
      description: "Set the member's address and membership status.",
      content: (
        <>
          <FormField label="Address" htmlFor="member-address">
            <textarea
              id="member-address"
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Enter home address"
              className={textareaClassName}
            />
          </FormField>

          <FormField label="Status" htmlFor="member-status" required>
            <div className="grid grid-cols-3 gap-2">
              {(["active", "visitor", "inactive"] as MemberStatus[]).map(
                (opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setStatus(opt)}
                    className={`min-h-[42px] rounded-xl border text-sm font-medium capitalize transition-colors ${
                      status === opt
                        ? "border-church-navy bg-church-navy text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-church-ice"
                    }`}
                  >
                    {opt}
                  </button>
                )
              )}
            </div>
          </FormField>
        </>
      ),
    },
    {
      id: "groups",
      title: "Group (Optional)",
      description:
        "Assign to one or more ministries now, or skip and assign later.",
      content:
        groups.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-white p-4 text-center text-sm text-slate-500">
            No groups created yet. You can skip this step and assign later.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {groups.map((group) => {
              const selected = selectedGroupIds.includes(group.id);
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => toggleGroupSelection(group.id)}
                  className={`min-h-[40px] rounded-full border px-4 text-sm font-medium transition-colors ${
                    selected
                      ? "border-church-sky bg-church-sky text-white"
                      : "border-slate-200 bg-white text-church-navy hover:bg-church-ice"
                  }`}
                >
                  {group.name}
                </button>
              );
            })}
          </div>
        ),
    },
    {
      id: "review",
      title: "Review & Save",
      description: "Double-check the details before saving.",
      content: (
        <dl className="divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white text-sm">
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Full Name</dt>
            <dd className="font-semibold text-church-navy">{fullName || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Birthday</dt>
            <dd className="text-church-navy">
              {birthday ? formatDisplayDate(birthday) : "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Gender</dt>
            <dd className="text-church-navy">{gender || "—"}</dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Address</dt>
            <dd className="max-w-[60%] text-right text-church-navy">
              {address || "—"}
            </dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Status</dt>
            <dd className="capitalize font-medium text-church-navy">{status}</dd>
          </div>
          <div className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-slate-500">Groups</dt>
            <dd className="text-right text-church-navy">
              {selectedGroupIds.length > 0
                ? selectedGroupIds
                    .map((id) => groupNameById.get(id))
                    .filter(Boolean)
                    .join(", ")
                : "None yet"}
            </dd>
          </div>
        </dl>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-church-sky">
            Directory
          </p>
          <h1 className="text-xl font-bold tracking-tight text-church-navy sm:text-2xl">
            Members
          </h1>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-5 text-sm font-semibold text-white transition-colors hover:bg-church-navy-dark sm:w-auto"
        >
          <Plus className="h-4 w-4 text-church-sky" />
          <span>Add Member</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or address..."
            className="min-h-[42px] w-full rounded-full border border-slate-200 bg-white pl-10 pr-4 text-sm text-church-navy placeholder:text-slate-400 focus:border-church-sky focus:outline-none focus:ring-2 focus:ring-church-sky/20"
          />
        </div>

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {(["all", "active", "visitor", "inactive"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-semibold capitalize transition-colors ${
                statusFilter === tab
                  ? "bg-church-navy text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-church-ice"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-6 w-6 animate-spin text-church-sky" />
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <Users className="h-8 w-8 text-church-sky" />
          <p className="mt-3 text-sm font-semibold text-church-navy">
            {members.length === 0 ? "No members yet" : "No matching members"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {members.length === 0
              ? 'Tap "Add Member" to add your first member.'
              : "Try a different search or filter."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredMembers.map((member) => (
            <div
              key={member.id}
              className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-church-ice text-xs font-bold text-church-navy">
                    {getInitials(member.full_name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-church-navy">
                      {member.full_name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {[member.gender, member.birthday ? formatDisplayDate(member.birthday) : null]
                        .filter(Boolean)
                        .join(" · ") || "No extra details"}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                    STATUS_BADGE[member.status]
                  }`}
                >
                  {member.status}
                </span>
              </div>

              {member.address && (
                <p className="truncate text-xs text-slate-500">
                  {member.address}
                </p>
              )}

              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                <div className="flex flex-wrap gap-1">
                  {member.groupIds.length > 0 ? (
                    member.groupIds.map((id) => (
                      <span
                        key={id}
                        className="rounded-full bg-church-ice px-2 py-0.5 text-[11px] font-medium text-church-navy"
                      >
                        {groupNameById.get(id)}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      No group assigned
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(member)}
                    aria-label={`Edit ${member.full_name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-church-ice hover:text-church-navy"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(member)}
                    aria-label={`Delete ${member.full_name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reusable Add/Edit Member Wizard Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingMember ? "Edit Member" : "Add Member"}
        description="Complete the steps below."
        size="md"
      >
        <WizardForm
          steps={wizardSteps}
          onSubmit={handleSave}
          submitting={submitting}
          submitLabel={editingMember ? "Update Member" : "Save Member"}
          onCancel={() => setModalOpen(false)}
        />
      </Modal>

      {/* Reusable Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete member"
        message={`Are you sure you want to remove "${deleteTarget?.full_name}"? This cannot be undone.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
