"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  GitBranch,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { revalidatePublicHomepage } from "@/app/actions/revalidate";
import type { Group, Member } from "@/types/database";
import { Modal } from "@/components/shared/modal";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CustomSelect } from "@/components/shared/custom-select";
import {
  GroupHierarchy,
  type HierarchyMember,
  type SelectedHierarchyMember,
} from "@/components/shared/group-hierarchy";
import {
  FormField,
  inputClassName,
  textareaClassName,
} from "@/components/shared/form-field";
import { useToast } from "@/components/shared/toast";

interface GroupLink {
  member_id: string;
  parent_member_id: string | null;
}

interface GroupWithMembers extends Group {
  links: GroupLink[];
}

interface MemberActionTarget {
  groupId: string;
  memberId: string;
  memberName: string;
  currentParentId: string; // "" = reports to Group Leader
  isDirect: boolean;
  parentName: string | null;
  subCount: number;
}

export default function GroupsPage() {
  const { showToast } = useToast();
  const [groups, setGroups] = useState<GroupWithMembers[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [hierarchyReady, setHierarchyReady] = useState(true);

  // Add/Edit group modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GroupWithMembers | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [leaderId, setLeaderId] = useState("");
  const [nameError, setNameError] = useState("");
  const [saving, setSaving] = useState(false);

  // Diagram modal
  const [diagramGroupId, setDiagramGroupId] = useState<string | null>(null);

  // Manage members (hierarchy) modal
  const [rosterGroupId, setRosterGroupId] = useState<string | null>(null);
  const [addMemberId, setAddMemberId] = useState("");
  const [addParentId, setAddParentId] = useState(""); // "" = reports to Group Leader
  const [addingMember, setAddingMember] = useState(false);

  // Member Actions bottom sheet (shared by Tree, Diagram, and Manage Members)
  const [actionTarget, setActionTarget] = useState<MemberActionTarget | null>(
    null
  );
  const [editParentId, setEditParentId] = useState("");
  const [savingPlacement, setSavingPlacement] = useState(false);

  // Remove member confirm
  const [removeTarget, setRemoveTarget] = useState<{
    groupId: string;
    memberId: string;
    memberName: string;
    subCount: number;
  } | null>(null);
  const [removing, setRemoving] = useState(false);

  // Delete group confirm
  const [deleteTarget, setDeleteTarget] = useState<GroupWithMembers | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    setLoading(true);
    try {
      const [{ data: groupRows }, { data: memberRows }, linkQuery] =
        await Promise.all([
          supabase.from("groups").select("*").order("name"),
          supabase
            .from("members")
            .select("*")
            .order("full_name", { ascending: true }),
          supabase
            .from("group_members")
            .select("group_id, member_id, parent_member_id"),
        ]);

      let linkRows: Array<{
        group_id: string;
        member_id: string;
        parent_member_id?: string | null;
      }> = [];

      if (linkQuery.error) {
        // Fallback before add-group-hierarchy.sql migration is executed
        setHierarchyReady(false);
        const { data: legacyLinks } = await supabase
          .from("group_members")
          .select("group_id, member_id");
        linkRows = legacyLinks ?? [];
      } else {
        setHierarchyReady(true);
        linkRows = linkQuery.data ?? [];
      }

      const map = new Map<string, GroupLink[]>();
      linkRows.forEach((link) => {
        const list = map.get(link.group_id) ?? [];
        list.push({
          member_id: link.member_id,
          parent_member_id: link.parent_member_id ?? null,
        });
        map.set(link.group_id, list);
      });

      setMembers(memberRows ?? []);
      setGroups(
        (groupRows ?? []).map((g) => ({
          ...g,
          links: map.get(g.id) ?? [],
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

  const memberById = useMemo(() => {
    const map = new Map<string, Member>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const memberName = useCallback(
    (id: string | null) => (id ? memberById.get(id)?.full_name ?? "—" : "—"),
    [memberById]
  );

  const rosterGroup = useMemo(
    () => groups.find((g) => g.id === rosterGroupId) ?? null,
    [groups, rosterGroupId]
  );

  const diagramGroup = useMemo(
    () => groups.find((g) => g.id === diagramGroupId) ?? null,
    [groups, diagramGroupId]
  );

  const actionGroup = useMemo(
    () =>
      actionTarget
        ? groups.find((g) => g.id === actionTarget.groupId) ?? null
        : null,
    [groups, actionTarget]
  );

  const buildHierarchyMembers = (group: GroupWithMembers): HierarchyMember[] =>
    group.links.reduce<HierarchyMember[]>((acc, link) => {
      const member = memberById.get(link.member_id);
      if (member) {
        acc.push({
          id: member.id,
          fullName: member.full_name,
          parentMemberId: link.parent_member_id,
        });
      }
      return acc;
    }, []);

  const openMemberAction = (
    group: GroupWithMembers,
    info: {
      memberId: string;
      memberName: string;
      currentParentId: string;
      isDirect: boolean;
      parentName: string | null;
      subCount: number;
    }
  ) => {
    setActionTarget({
      groupId: group.id,
      ...info,
    });
    setEditParentId(info.currentParentId);
  };

  const handleSelectFromHierarchy = (
    group: GroupWithMembers,
    info: SelectedHierarchyMember
  ) => {
    openMemberAction(group, {
      memberId: info.member.id,
      memberName: info.member.fullName,
      currentParentId: info.member.parentMemberId ?? "",
      isDirect: info.isDirect,
      parentName: info.parentName,
      subCount: info.subCount,
    });
  };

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

      // If a leader is assigned, remove any duplicate row of the leader in group_members
      // (and promote any sub-members that reported under them up to the leader level).
      if (editing && leaderId) {
        if (hierarchyReady) {
          await supabase
            .from("group_members")
            .update({ parent_member_id: null })
            .eq("group_id", editing.id)
            .eq("parent_member_id", leaderId);
        }
        await supabase
          .from("group_members")
          .delete()
          .eq("group_id", editing.id)
          .eq("member_id", leaderId);
      }

      setModalOpen(false);
      showToast(editing ? "Group updated." : "Group created.", "success");
      await loadData();
      void revalidatePublicHomepage();
    } catch {
      showToast("Could not save group. Name may already exist.", "error");
    } finally {
      setSaving(false);
    }
  };

  const openRoster = (group: GroupWithMembers, presetParentId = "") => {
    setRosterGroupId(group.id);
    setAddMemberId("");
    setAddParentId(presetParentId);
  };

  const handleAddMemberToGroup = async () => {
    if (!rosterGroup || !addMemberId) return;
    if (rosterGroup.leader_id && addMemberId === rosterGroup.leader_id) {
      showToast("This person is already the group leader.", "info");
      return;
    }
    if (addParentId && addParentId === addMemberId) {
      showToast("A member cannot report to themselves.", "error");
      return;
    }

    setAddingMember(true);
    try {
      const supabase = createClient();
      const { error } = hierarchyReady
        ? await supabase.from("group_members").insert({
            group_id: rosterGroup.id,
            member_id: addMemberId,
            parent_member_id: addParentId || null,
          })
        : await supabase.from("group_members").insert({
            group_id: rosterGroup.id,
            member_id: addMemberId,
          });

      if (error) {
        if (error.code === "23505") {
          showToast("That member is already in this group.", "info");
          return;
        }
        throw error;
      }

      if (addParentId && !hierarchyReady) {
        showToast(
          "Member added. Run supabase/add-group-hierarchy.sql for sub-members.",
          "info"
        );
      } else {
        showToast(
          addParentId ? "Sub-member assigned!" : "Member added to group!",
          "success"
        );
      }

      setAddMemberId("");
      setAddParentId("");
      await loadData();
      void revalidatePublicHomepage();
    } catch {
      showToast("Could not assign member.", "error");
    } finally {
      setAddingMember(false);
    }
  };

  const handleSavePlacement = async () => {
    if (!actionTarget) return;
    if (!hierarchyReady) {
      showToast(
        "Run supabase/add-group-hierarchy.sql in Supabase SQL Editor first.",
        "info"
      );
      return;
    }
    if (editParentId === actionTarget.currentParentId) {
      setActionTarget(null);
      return;
    }
    if (editParentId === actionTarget.memberId) return;

    setSavingPlacement(true);
    try {
      const supabase = createClient();

      // Enforce 2-level depth: if moving a direct member under someone else,
      // promote their existing sub-members up to the Group Leader first.
      if (editParentId && actionTarget.subCount > 0) {
        await supabase
          .from("group_members")
          .update({ parent_member_id: null })
          .eq("group_id", actionTarget.groupId)
          .eq("parent_member_id", actionTarget.memberId);
      }

      const { error } = await supabase
        .from("group_members")
        .update({ parent_member_id: editParentId || null })
        .eq("group_id", actionTarget.groupId)
        .eq("member_id", actionTarget.memberId);

      if (error) throw error;

      setActionTarget(null);
      showToast(
        editParentId && actionTarget.subCount > 0
          ? "Moved! Their sub-members were placed under the Group Leader."
          : "Member placement updated!",
        "success"
      );
      await loadData();
      void revalidatePublicHomepage();
    } catch {
      showToast("Could not update placement.", "error");
    } finally {
      setSavingPlacement(false);
    }
  };

  const handleAddSubShortcut = () => {
    if (!actionTarget || !actionGroup) return;
    const parentMemberId = actionTarget.memberId;
    setActionTarget(null);
    setDiagramGroupId(null);
    openRoster(actionGroup, parentMemberId);
  };

  const handleConfirmRemoveMember = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      const supabase = createClient();

      // Promote any sub-members up to Group Leader before deleting parent
      if (hierarchyReady && removeTarget.subCount > 0) {
        await supabase
          .from("group_members")
          .update({ parent_member_id: null })
          .eq("group_id", removeTarget.groupId)
          .eq("parent_member_id", removeTarget.memberId);
      }

      const { error } = await supabase
        .from("group_members")
        .delete()
        .eq("group_id", removeTarget.groupId)
        .eq("member_id", removeTarget.memberId);

      if (error) throw error;

      setRemoveTarget(null);
      showToast(
        removeTarget.subCount > 0
          ? "Member removed. Their sub-members were moved under the Leader."
          : "Member removed from group.",
        "info"
      );
      await loadData();
      void revalidatePublicHomepage();
    } catch {
      showToast("Could not remove member.", "error");
    } finally {
      setRemoving(false);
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
      void revalidatePublicHomepage();
    } catch {
      showToast("Could not delete group.", "error");
    } finally {
      setDeleting(false);
    }
  };

  // Precomputed roster data for the open Manage Members modal
  const rosterDetails = useMemo(() => {
    if (!rosterGroup) {
      return {
        unassignedMembers: [] as Member[],
        directMembers: [] as GroupLink[],
        subsByParent: new Map<string, GroupLink[]>(),
      };
    }

    const assignedSet = new Set(rosterGroup.links.map((l) => l.member_id));
    if (rosterGroup.leader_id) {
      assignedSet.add(rosterGroup.leader_id);
    }
    const unassignedMembers = members.filter((m) => !assignedSet.has(m.id));

    const directMembers = rosterGroup.links
      .filter(
        (l) => !l.parent_member_id || !assignedSet.has(l.parent_member_id)
      )
      .sort((a, b) =>
        memberName(a.member_id).localeCompare(memberName(b.member_id))
      );

    const directIdSet = new Set(directMembers.map((d) => d.member_id));
    const subsByParent = new Map<string, GroupLink[]>();

    rosterGroup.links.forEach((l) => {
      if (
        l.parent_member_id &&
        l.parent_member_id !== l.member_id &&
        directIdSet.has(l.parent_member_id)
      ) {
        const list = subsByParent.get(l.parent_member_id) ?? [];
        list.push(l);
        subsByParent.set(l.parent_member_id, list);
      }
    });

    subsByParent.forEach((list) =>
      list.sort((a, b) =>
        memberName(a.member_id).localeCompare(memberName(b.member_id))
      )
    );

    return { unassignedMembers, directMembers, subsByParent };
  }, [rosterGroup, members, memberName]);

  // Options for the Member Actions "Reports Under" selector (1-step move!)
  const parentOptions = useMemo(() => {
    if (!actionGroup || !actionTarget) return [];
    const assignedSet = new Set(actionGroup.links.map((l) => l.member_id));
    const directs = actionGroup.links
      .filter(
        (l) =>
          l.member_id !== actionTarget.memberId &&
          (!l.parent_member_id || !assignedSet.has(l.parent_member_id))
      )
      .sort((a, b) =>
        memberName(a.member_id).localeCompare(memberName(b.member_id))
      );

    return [
      {
        value: "",
        label: "Group Leader (Direct Member)",
        sublabel: actionGroup.leader_id
          ? `Leader: ${memberName(actionGroup.leader_id)}`
          : "Top level under group",
      },
      ...directs.map((d) => ({
        value: d.member_id,
        label: memberName(d.member_id),
        sublabel: "Move as sub-member",
      })),
    ];
  }, [actionGroup, actionTarget, memberName]);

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

      {!hierarchyReady && !loading && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          To enable <strong>Sub-members</strong>, run{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[11px]">
            supabase/add-group-hierarchy.sql
          </code>{" "}
          in your Supabase SQL Editor and refresh this page.
        </div>
      )}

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
          {groups.map((group) => {
            const directCount = group.links.filter(
              (l) => !l.parent_member_id
            ).length;
            const subCount = group.links.length - directCount;

            return (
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
                      {group.links.length}
                    </span>
                  </div>
                  {group.description && (
                    <p className="mt-1 text-xs text-slate-500">
                      {group.description}
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span>
                      Leader:{" "}
                      <span className="font-medium text-church-navy">
                        {memberName(group.leader_id)}
                      </span>
                    </span>
                    {subCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-church-sky">
                        <GitBranch className="h-3 w-3" />
                        {directCount} direct &middot; {subCount} sub
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openRoster(group)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-church-navy px-4 text-xs font-semibold text-white shadow-xs hover:bg-church-navy-dark"
                    >
                      <Users className="h-3.5 w-3.5 text-church-sky" />
                      <span>Manage Members</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiagramGroupId(group.id)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-church-sky px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-church-sky-dark"
                    >
                      <GitBranch className="h-3.5 w-3.5 text-white" />
                      <span>Diagram</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(group)}
                      aria-label={`Edit ${group.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-church-ice-border bg-church-ice text-church-navy hover:bg-church-ice-border/70"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(group)}
                      aria-label={`Delete ${group.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-red-200/80 bg-red-50 text-red-600 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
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

      {/* Group Hierarchy Diagram Modal (Interactive — tap any member/sub-member to edit!) */}
      <Modal
        open={Boolean(diagramGroup)}
        onClose={() => setDiagramGroupId(null)}
        title={`${diagramGroup?.name ?? ""} — Structure`}
        description="Switch between Tree View and Diagram View."
        size="lg"
      >
        {diagramGroup && (
          <GroupHierarchy
            groupName={diagramGroup.name}
            leaderName={
              diagramGroup.leader_id
                ? memberName(diagramGroup.leader_id)
                : null
            }
            members={buildHierarchyMembers(diagramGroup)}
            onSelectMember={(info) =>
              handleSelectFromHierarchy(diagramGroup, info)
            }
          />
        )}
      </Modal>

      {/* Manage Members (Leader -> Member -> Sub-member) Modal */}
      <Modal
        open={Boolean(rosterGroup)}
        onClose={() => setRosterGroupId(null)}
        title={`Manage Members — ${rosterGroup?.name ?? ""}`}
        description="Assign direct members under the leader, or sub-members under any direct member."
        size="lg"
      >
        {rosterGroup && (
          <div className="flex flex-col gap-5">
            {/* Add Member / Sub-member Form */}
            <div className="rounded-2xl border border-church-ice-border bg-church-ice/40 p-4">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-church-navy">
                <UserPlus className="h-4 w-4 text-church-sky" />
                Add to Group
              </p>

              {rosterDetails.unassignedMembers.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {members.length === 0
                    ? "No members created yet. Add members first in the Members tab."
                    : "All members are already assigned to this group."}
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField label="Member" htmlFor="add-roster-member">
                    <CustomSelect
                      id="add-roster-member"
                      value={addMemberId}
                      onChange={setAddMemberId}
                      placeholder="Select member..."
                      searchable
                      searchPlaceholder="Search member..."
                      options={rosterDetails.unassignedMembers.map((m) => ({
                        value: m.id,
                        label: m.full_name,
                      }))}
                    />
                  </FormField>

                  <FormField
                    label="Reports Under"
                    htmlFor="add-roster-parent"
                  >
                    <CustomSelect
                      id="add-roster-parent"
                      value={addParentId}
                      onChange={setAddParentId}
                      placeholder="Group Leader (Direct Member)"
                      searchable={rosterDetails.directMembers.length > 4}
                      searchPlaceholder="Search direct member..."
                      options={[
                        {
                          value: "",
                          label: "Group Leader (Direct Member)",
                          sublabel: rosterGroup.leader_id
                            ? `Leader: ${memberName(rosterGroup.leader_id)}`
                            : "Top level under group",
                        },
                        ...rosterDetails.directMembers.map((d) => ({
                          value: d.member_id,
                          label: memberName(d.member_id),
                          sublabel: "Assign as sub-member",
                        })),
                      ]}
                    />
                  </FormField>

                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      onClick={handleAddMemberToGroup}
                      disabled={!addMemberId || addingMember}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-5 text-sm font-semibold text-white hover:bg-church-navy-dark disabled:opacity-50 sm:w-auto"
                    >
                      {addingMember ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Plus className="h-4 w-4 text-church-sky" />
                      )}
                      <span>
                        {addParentId ? "Assign Sub-member" : "Add Member"}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Current Hierarchy List */}
            <div className="flex flex-col gap-2.5">
              {/* Leader row */}
              <div className="flex items-center gap-2.5 rounded-xl bg-church-navy px-3.5 py-2.5 text-white">
                <ShieldCheck className="h-4 w-4 shrink-0 text-church-sky" />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-200">
                    Group Leader
                  </p>
                  <p className="truncate text-sm font-semibold">
                    {rosterGroup.leader_id
                      ? memberName(rosterGroup.leader_id)
                      : "Not assigned yet"}
                  </p>
                </div>
              </div>

              {rosterDetails.directMembers.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                  No members in this group yet.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {rosterDetails.directMembers.map((direct) => {
                    const subs =
                      rosterDetails.subsByParent.get(direct.member_id) ?? [];
                    const directName = memberName(direct.member_id);

                    return (
                      <div
                        key={direct.member_id}
                        className="rounded-xl border border-slate-200 bg-white p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-church-navy">
                              {directName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Direct member
                              {subs.length > 0
                                ? ` · ${subs.length} sub-member${
                                    subs.length === 1 ? "" : "s"
                                  }`
                                : ""}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                openMemberAction(rosterGroup, {
                                  memberId: direct.member_id,
                                  memberName: directName,
                                  currentParentId: "",
                                  isDirect: true,
                                  parentName: null,
                                  subCount: subs.length,
                                })
                              }
                              aria-label={`Edit ${directName}`}
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-church-ice-border bg-church-ice px-3 text-xs font-semibold text-church-navy hover:bg-church-ice-border/70"
                            >
                              <Pencil className="h-3 w-3" />
                              <span>Edit</span>
                            </button>
                          </div>
                        </div>

                        {/* Sub-members */}
                        {subs.length > 0 && (
                          <ul className="ml-3 mt-2.5 flex flex-col gap-1.5 border-l-2 border-church-sky/30 pl-3">
                            {subs.map((sub) => {
                              const subName = memberName(sub.member_id);
                              return (
                                <li
                                  key={sub.member_id}
                                  className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold text-church-navy">
                                      {subName}
                                    </p>
                                    <p className="text-[10px] text-slate-400">
                                      Sub-member
                                    </p>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      openMemberAction(rosterGroup, {
                                        memberId: sub.member_id,
                                        memberName: subName,
                                        currentParentId: direct.member_id,
                                        isDirect: false,
                                        parentName: directName,
                                        subCount: 0,
                                      })
                                    }
                                    aria-label={`Edit ${subName}`}
                                    className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-church-ice-border bg-white px-2.5 text-[11px] font-semibold text-church-navy hover:bg-church-ice"
                                  >
                                    <Pencil className="h-3 w-3 text-church-sky" />
                                    <span>Edit</span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Member Actions Bottom Sheet (shared by Tree, Diagram, & Manage Members) */}
      <Modal
        open={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        title={actionTarget?.memberName ?? "Member Actions"}
        description={
          actionTarget
            ? actionTarget.isDirect
              ? `Direct Member${
                  actionTarget.subCount > 0
                    ? ` · ${actionTarget.subCount} sub-member(s)`
                    : ""
                }`
              : `Sub-member under ${actionTarget.parentName ?? "member"}`
            : undefined
        }
        size="sm"
      >
        {actionTarget && actionGroup && (
          <div className="flex flex-col gap-4">
            <FormField
              label="Reports Under"
              htmlFor="action-parent-select"
              hint={
                actionTarget.isDirect && actionTarget.subCount > 0
                  ? "Moving this member under someone else will place their sub-members under the Group Leader."
                  : "Move directly in one step between the Leader or any direct member."
              }
            >
              <CustomSelect
                id="action-parent-select"
                value={editParentId}
                onChange={setEditParentId}
                searchable={parentOptions.length > 5}
                searchPlaceholder="Search member..."
                options={parentOptions}
              />
            </FormField>

            <button
              type="button"
              onClick={handleSavePlacement}
              disabled={savingPlacement}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-5 text-sm font-semibold text-white hover:bg-church-navy-dark disabled:opacity-60"
            >
              {savingPlacement ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4 text-church-sky" />
              )}
              <span>Save Placement</span>
            </button>

            {actionTarget.isDirect && (
              <button
                type="button"
                onClick={handleAddSubShortcut}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-church-sky px-5 text-sm font-semibold text-white hover:bg-church-sky-dark"
              >
                <UserPlus className="h-4 w-4" />
                <span>Add Sub-member under {actionTarget.memberName}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const target = actionTarget;
                setActionTarget(null);
                setRemoveTarget({
                  groupId: target.groupId,
                  memberId: target.memberId,
                  memberName: target.memberName,
                  subCount: target.subCount,
                });
              }}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-red-200 bg-red-50 px-5 text-sm font-semibold text-red-600 hover:bg-red-100"
            >
              <Trash2 className="h-4 w-4" />
              <span>Remove from Group</span>
            </button>
          </div>
        )}
      </Modal>

      {/* Confirm remove member from group */}
      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemoveMember}
        title="Remove from group"
        message={
          removeTarget && removeTarget.subCount > 0
            ? `Remove "${removeTarget.memberName}" from this group? Their ${removeTarget.subCount} sub-member(s) will be moved directly under the Group Leader.`
            : `Remove "${removeTarget?.memberName ?? ""}" from this group?`
        }
        confirmLabel="Remove"
        variant="danger"
        loading={removing}
      />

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
