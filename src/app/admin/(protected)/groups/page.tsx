"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Layers, Loader2, Pencil, Plus, Trash2, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Group, Member } from "@/types/database";
import { Modal } from "@/components/shared/modal";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CustomSelect } from "@/components/shared/custom-select";
import {
  FormField,
  inputClassName,
  textareaClassName,
} from "@/components/shared/form-field";
import { useToast } from "@/components/shared/toast";

interface GroupWithMembers extends Group {
  memberIds: string[];
}

export default function GroupsPage() {
  const { showToast } = useToast();
  const [groups, setGroups] = useState<GroupWithMembers[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  // Add/Edit group modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GroupWithMembers | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [leaderId, setLeaderId] = useState("");
  const [nameError, setNameError] = useState("");
  const [saving, setSaving] = useState(false);

  // Manage members modal
  const [rosterGroup, setRosterGroup] = useState<GroupWithMembers | null>(null);
  const [rosterIds, setRosterIds] = useState<string[]>([]);
  const [savingRoster, setSavingRoster] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<GroupWithMembers | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    setLoading(true);
    try {
      const [{ data: groupRows }, { data: memberRows }, { data: links }] =
        await Promise.all([
          supabase.from("groups").select("*").order("name"),
          supabase
            .from("members")
            .select("*")
            .order("full_name", { ascending: true }),
          supabase.from("group_members").select("group_id, member_id"),
        ]);

      const map = new Map<string, string[]>();
      (links ?? []).forEach((link) => {
        const list = map.get(link.group_id) ?? [];
        list.push(link.member_id);
        map.set(link.group_id, list);
      });

      setMembers(memberRows ?? []);
      setGroups(
        (groupRows ?? []).map((g) => ({
          ...g,
          memberIds: map.get(g.id) ?? [],
        }))
      );
    } catch {
      showToast("Failed to load groups.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setLeaderId("");
    setNameError("");
    setModalOpen(true);
  };

  const openEdit = (group: GroupWithMembers) => {
    setEditing(group);
    setName(group.name);
    setDescription(group.description ?? "");
    setLeaderId(group.leader_id ?? "");
    setNameError("");
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameError("Group name is required.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        leader_id: leaderId || null,
      };

      const { error } = editing
        ? await supabase.from("groups").update(payload).eq("id", editing.id)
        : await supabase.from("groups").insert(payload);

      if (error) throw error;

      setModalOpen(false);
      showToast(editing ? "Group updated." : "Group created.", "success");
      await loadData();
    } catch {
      showToast("Could not save group. Name may already exist.", "error");
    } finally {
      setSaving(false);
    }
  };

  const openRoster = (group: GroupWithMembers) => {
    setRosterGroup(group);
    setRosterIds(group.memberIds);
  };

  const toggleRosterMember = (memberId: string) => {
    setRosterIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : [...prev, memberId]
    );
  };

  const handleSaveRoster = async () => {
    if (!rosterGroup) return;
    setSavingRoster(true);
    try {
      const supabase = createClient();
      await supabase
        .from("group_members")
        .delete()
        .eq("group_id", rosterGroup.id);

      if (rosterIds.length > 0) {
        const { error } = await supabase.from("group_members").insert(
          rosterIds.map((memberId) => ({
            group_id: rosterGroup.id,
            member_id: memberId,
          }))
        );
        if (error) throw error;
      }

      setRosterGroup(null);
      showToast("Group members updated.", "success");
      await loadData();
    } catch {
      showToast("Failed to update group members.", "error");
    } finally {
      setSavingRoster(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("groups")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;

      setDeleteTarget(null);
      showToast("Group deleted.", "info");
      await loadData();
    } catch {
      showToast("Could not delete group.", "error");
    } finally {
      setDeleting(false);
    }
  };

  const memberName = (id: string | null) =>
    id ? members.find((m) => m.id === id)?.full_name ?? "—" : "—";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-church-sky">
            Ministries
          </p>
          <h1 className="text-xl font-bold tracking-tight text-church-navy sm:text-2xl">
            Groups
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-5 text-sm font-semibold text-white hover:bg-church-navy-dark sm:w-auto"
        >
          <Plus className="h-4 w-4 text-church-sky" />
          <span>New Group</span>
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-6 w-6 animate-spin text-church-sky" />
        </div>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <Layers className="h-8 w-8 text-church-sky" />
          <p className="mt-3 text-sm font-semibold text-church-navy">
            No groups created yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Create ministries like Youth, Music, Ushering, or Media.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {groups.map((group) => (
            <div
              key={group.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-church-navy">
                    {group.name}
                  </h2>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-church-ice px-2.5 py-1 text-xs font-semibold text-church-navy">
                    <Users className="h-3.5 w-3.5 text-church-sky" />
                    {group.memberIds.length}
                  </span>
                </div>
                {group.description && (
                  <p className="mt-1 text-xs text-slate-500">
                    {group.description}
                  </p>
                )}
                <p className="mt-2 text-xs text-slate-500">
                  Leader:{" "}
                  <span className="font-medium text-church-navy">
                    {memberName(group.leader_id)}
                  </span>
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => openRoster(group)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-church-ice px-3.5 text-xs font-semibold text-church-navy hover:bg-church-ice-border/60"
                >
                  <Users className="h-3.5 w-3.5 text-church-sky" />
                  <span>Manage Members</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(group)}
                    aria-label={`Edit ${group.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-church-ice hover:text-church-navy"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(group)}
                    aria-label={`Delete ${group.name}`}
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

      {/* Create/Edit Group Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Group" : "New Group"}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4" noValidate>
          <FormField
            label="Group Name"
            htmlFor="group-name"
            required
            error={nameError}
          >
            <input
              id="group-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError("");
              }}
              placeholder="e.g. Youth, Music, Ushering"
              className={inputClassName}
            />
          </FormField>

          <FormField label="Description" htmlFor="group-desc">
            <textarea
              id="group-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description of this ministry"
              className={textareaClassName}
            />
          </FormField>

          <FormField label="Leader (Optional)" htmlFor="group-leader">
            <CustomSelect
              id="group-leader"
              value={leaderId}
              onChange={setLeaderId}
              placeholder="No leader assigned"
              searchable
              searchPlaceholder="Search member..."
              options={[
                { value: "", label: "No leader assigned" },
                ...members.map((m) => ({
                  value: m.id,
                  label: m.full_name,
                })),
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
              disabled={saving}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-church-navy px-6 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editing ? "Update Group" : "Create Group"}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Manage Members Modal */}
      <Modal
        open={Boolean(rosterGroup)}
        onClose={() => setRosterGroup(null)}
        title={`Members — ${rosterGroup?.name ?? ""}`}
        description="Tap members to add or remove them from this group."
      >
        {members.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No members added yet. Add members first in the Members tab.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex max-h-72 flex-col gap-2 overflow-y-auto pr-1">
              {members.map((member) => {
                const checked = rosterIds.includes(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => toggleRosterMember(member.id)}
                    className={`flex min-h-[46px] items-center justify-between rounded-xl border px-3.5 text-left text-sm font-medium transition-colors ${
                      checked
                        ? "border-church-sky bg-church-ice text-church-navy"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span>{member.full_name}</span>
                    <span
                      className={`h-4 w-4 rounded-full border ${
                        checked
                          ? "border-church-sky bg-church-sky"
                          : "border-slate-300"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setRosterGroup(null)}
                className="min-h-[42px] rounded-full border border-slate-200 px-5 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveRoster}
                disabled={savingRoster}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full bg-church-navy px-6 text-sm font-semibold text-white disabled:opacity-60"
              >
                {savingRoster && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Roster ({rosterIds.length})</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete group"
        message={`Delete "${deleteTarget?.name}"? Members themselves will not be deleted.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
