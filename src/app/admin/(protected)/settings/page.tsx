"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Building2,
  Eye,
  EyeOff,
  HandCoins,
  KeyRound,
  Loader2,
  Plus,
  Save,
  Trash2,
  UserCog,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { revalidatePublicHomepage } from "@/app/actions/revalidate";
import type { GivingPurpose } from "@/types/database";
import { AccordionItem } from "@/components/shared/accordion";
import {
  FormField,
  inputClassName,
  textareaClassName,
} from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useToast } from "@/components/shared/toast";

type SettingsSection = "profile" | "purposes" | "account" | null;

export default function SettingsPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [openSection, setOpenSection] = useState<SettingsSection>(null);

  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [churchName, setChurchName] = useState("Family Christian Fellowship");
  const [tagline, setTagline] = useState(
    "Whatever your need is, God can meet that need."
  );
  const [seniorPastor, setSeniorPastor] = useState("");
  const [address, setAddress] = useState("Brgy. Payao, Catbalogan City");

  // Giving purposes
  const [purposes, setPurposes] = useState<GivingPurpose[]>([]);
  const [newPurpose, setNewPurpose] = useState("");
  const [addingPurpose, setAddingPurpose] = useState(false);
  const [deletePurposeTarget, setDeletePurposeTarget] =
    useState<GivingPurpose | null>(null);
  const [deletingPurpose, setDeletingPurpose] = useState(false);

  // Admin Account (Username & Password)
  const [adminUserId, setAdminUserId] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState("");
  const [username, setUsername] = useState("Admin");
  const [usernameError, setUsernameError] = useState("");
  const [savingUsername, setSavingUsername] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const toggleSection = (section: Exclude<SettingsSection, null>) => {
    setOpenSection((prev) => (prev === section ? null : section));
  };

  const loadData = useCallback(async () => {
    const supabase = createClient();
    setLoading(true);
    try {
      const [
        { data: settings },
        { data: purposeRows },
        {
          data: { user },
        },
      ] = await Promise.all([
        supabase.from("church_settings").select("*").limit(1).maybeSingle(),
        supabase.from("giving_purposes").select("*").order("name"),
        supabase.auth.getUser(),
      ]);

      if (settings) {
        setSettingsId(settings.id);
        setChurchName(settings.church_name);
        setTagline(settings.tagline);
        setSeniorPastor(settings.senior_pastor ?? "");
        setAddress(settings.address);
      }
      setPurposes(purposeRows ?? []);

      if (user) {
        setAdminUserId(user.id);
        setAdminEmail(user.email ?? "");
        let loadedUsername =
          typeof user.user_metadata?.username === "string" &&
          user.user_metadata.username.trim().length > 0
            ? user.user_metadata.username.trim()
            : "Admin";

        // Prefer admin_accounts table if the migration has been run
        const { data: accountRow, error: accountErr } = await supabase
          .from("admin_accounts")
          .select("username")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!accountErr && accountRow?.username) {
          loadedUsername = accountRow.username;
        }
        setUsername(loadedUsername);
      }
    } catch {
      showToast("Failed to load settings.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        church_name: churchName.trim(),
        tagline: tagline.trim(),
        senior_pastor: seniorPastor.trim(),
        address: address.trim(),
        updated_at: new Date().toISOString(),
      };

      const { error } = settingsId
        ? await supabase
            .from("church_settings")
            .update(payload)
            .eq("id", settingsId)
        : await supabase.from("church_settings").insert(payload);

      if (error) throw error;
      showToast("Church settings saved!", "success");
      await loadData();
      void revalidatePublicHomepage();
    } catch {
      showToast("Could not save settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleAddPurpose = async (e: FormEvent) => {
    e.preventDefault();
    if (!newPurpose.trim()) return;
    setAddingPurpose(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("giving_purposes")
        .insert({ name: newPurpose.trim(), is_active: true });
      if (error) throw error;
      setNewPurpose("");
      showToast("Giving purpose added.", "success");
      await loadData();
    } catch {
      showToast("Purpose already exists or could not be added.", "error");
    } finally {
      setAddingPurpose(false);
    }
  };

  const handleDeletePurpose = async () => {
    if (!deletePurposeTarget) return;
    setDeletingPurpose(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("giving_purposes")
        .delete()
        .eq("id", deletePurposeTarget.id);
      if (error) throw error;
      setDeletePurposeTarget(null);
      showToast("Giving purpose removed.", "info");
      await loadData();
    } catch {
      showToast("Could not remove purpose.", "error");
    } finally {
      setDeletingPurpose(false);
    }
  };

  const handleSaveUsername = async (e: FormEvent) => {
    e.preventDefault();
    setUsernameError("");

    const trimmed = username.trim();
    if (trimmed.length < 3) {
      setUsernameError("Username must be at least 3 characters.");
      return;
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
      setUsernameError(
        "Use only letters, numbers, dots, underscores, or hyphens."
      );
      return;
    }
    if (!adminUserId || !adminEmail) {
      setUsernameError("Unable to identify current admin account.");
      return;
    }

    setSavingUsername(true);
    try {
      const supabase = createClient();

      // Store in admin_accounts so /admin/login can resolve the new username
      const { error: tableError } = await supabase
        .from("admin_accounts")
        .upsert(
          {
            user_id: adminUserId,
            username: trimmed,
            email: adminEmail,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );

      if (tableError) {
        if (tableError.code === "23505") {
          setUsernameError("That username is already taken.");
          return;
        }
        if (tableError.code === "42P01") {
          setUsernameError(
            "Run supabase/add-admin-account.sql in Supabase SQL Editor first."
          );
          return;
        }
        throw tableError;
      }

      const { error: metaError } = await supabase.auth.updateUser({
        data: { username: trimmed },
      });
      if (metaError) throw metaError;

      setUsername(trimmed);
      showToast(`Username updated to "${trimmed}".`, "success");
    } catch {
      showToast("Could not update username. Please try again.", "error");
    } finally {
      setSavingUsername(false);
    }
  };

  const handleSavePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError("");

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    if (!adminEmail) {
      setPasswordError("Unable to verify current account.");
      return;
    }

    setSavingPassword(true);
    try {
      const supabase = createClient();

      // Verify current password before changing
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: adminEmail,
        password: currentPassword,
      });
      if (verifyError) {
        setPasswordError("Current password is incorrect.");
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateError) {
        setPasswordError(updateError.message);
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowCurrentPw(false);
      setShowNewPw(false);
      setShowConfirmPw(false);
      showToast("Password updated successfully!", "success");
    } catch {
      showToast("Could not update password. Please try again.", "error");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-church-sky">
          Configuration
        </p>
        <h1 className="text-xl font-bold tracking-tight text-church-navy sm:text-2xl">
          Church Settings
        </h1>
        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
          Tap a category below to view or edit its settings.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-6 w-6 animate-spin text-church-sky" />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Category 1: Church Profile */}
          <AccordionItem
            title="Church Profile"
            description="Church name, senior pastor, address, and motto"
            icon={<Building2 className="h-5 w-5" />}
            open={openSection === "profile"}
            onToggle={() => toggleSection("profile")}
          >
            <form onSubmit={handleSaveSettings} className="flex flex-col gap-4">
              <FormField label="Church Name" htmlFor="set-name" required>
                <input
                  id="set-name"
                  type="text"
                  value={churchName}
                  onChange={(e) => setChurchName(e.target.value)}
                  className={inputClassName}
                  required
                />
              </FormField>

              <FormField label="Senior Pastor" htmlFor="set-pastor">
                <input
                  id="set-pastor"
                  type="text"
                  value={seniorPastor}
                  onChange={(e) => setSeniorPastor(e.target.value)}
                  placeholder="Enter senior pastor's name"
                  className={inputClassName}
                />
              </FormField>

              <FormField label="Address" htmlFor="set-address" required>
                <textarea
                  id="set-address"
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className={textareaClassName}
                  required
                />
              </FormField>

              <FormField label="Tagline / Motto" htmlFor="set-tagline">
                <input
                  id="set-tagline"
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className={inputClassName}
                />
              </FormField>

              <button
                type="submit"
                disabled={saving}
                className="mt-1 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-6 text-sm font-semibold text-white hover:bg-church-navy-dark disabled:opacity-60 sm:w-auto sm:self-end"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 text-church-sky" />
                )}
                <span>Save Settings</span>
              </button>
            </form>
          </AccordionItem>

          {/* Category 2: Giving Purposes */}
          <AccordionItem
            title="Giving Purposes"
            description="Manage Offering, Love Gift, Missions, Fund, and custom types"
            icon={<HandCoins className="h-5 w-5" />}
            badge={purposes.length}
            open={openSection === "purposes"}
            onToggle={() => toggleSection("purposes")}
          >
            <div className="flex flex-col gap-4">
              <form onSubmit={handleAddPurpose} className="flex gap-2">
                <input
                  type="text"
                  value={newPurpose}
                  onChange={(e) => setNewPurpose(e.target.value)}
                  placeholder="e.g. Building Fund"
                  className={inputClassName}
                />
                <button
                  type="submit"
                  disabled={addingPurpose}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full bg-church-sky px-4 text-sm font-semibold text-white hover:bg-church-sky-dark disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add</span>
                </button>
              </form>

              {purposes.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                  No giving purposes added yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                  {purposes.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between px-3.5 py-2.5 text-sm"
                    >
                      <span className="font-medium text-church-navy">
                        {p.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDeletePurposeTarget(p)}
                        aria-label={`Delete ${p.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </AccordionItem>

          {/* Category 3: Admin Account */}
          <AccordionItem
            title="Admin Account"
            description="Change your login username and password"
            icon={<UserCog className="h-5 w-5" />}
            open={openSection === "account"}
            onToggle={() => toggleSection("account")}
          >
            <div className="flex flex-col gap-6">
              {/* Change Username */}
              <form
                onSubmit={handleSaveUsername}
                className="flex flex-col gap-3"
                noValidate
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-church-navy">
                  <UserCog className="h-4 w-4 text-church-sky" />
                  <span>Change Username</span>
                </div>

                <FormField
                  label="Username"
                  htmlFor="set-username"
                  required
                  error={usernameError}
                  hint="Used when signing in on the Admin Login page."
                >
                  <input
                    id="set-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (usernameError) setUsernameError("");
                    }}
                    placeholder="Admin"
                    className={inputClassName}
                  />
                </FormField>

                <button
                  type="submit"
                  disabled={savingUsername}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-church-sky px-5 text-sm font-semibold text-white hover:bg-church-sky-dark disabled:opacity-60 sm:w-auto sm:self-end"
                >
                  {savingUsername ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>Update Username</span>
                </button>
              </form>

              <div className="h-px bg-slate-100" />

              {/* Change Password */}
              <form
                onSubmit={handleSavePassword}
                className="flex flex-col gap-3"
                noValidate
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-church-navy">
                  <KeyRound className="h-4 w-4 text-church-sky" />
                  <span>Change Password</span>
                </div>

                {passwordError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                  >
                    {passwordError}
                  </div>
                )}

                <FormField
                  label="Current Password"
                  htmlFor="set-current-pw"
                  required
                >
                  <div className="relative">
                    <input
                      id="set-current-pw"
                      type={showCurrentPw ? "text" : "password"}
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value);
                        if (passwordError) setPasswordError("");
                      }}
                      placeholder="Enter current password"
                      className={`${inputClassName} pr-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((prev) => !prev)}
                      aria-label={
                        showCurrentPw ? "Hide password" : "Show password"
                      }
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-church-navy"
                    >
                      {showCurrentPw ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </FormField>

                <FormField
                  label="New Password"
                  htmlFor="set-new-pw"
                  required
                  hint="Minimum 6 characters."
                >
                  <div className="relative">
                    <input
                      id="set-new-pw"
                      type={showNewPw ? "text" : "password"}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (passwordError) setPasswordError("");
                      }}
                      placeholder="Enter new password"
                      className={`${inputClassName} pr-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((prev) => !prev)}
                      aria-label={
                        showNewPw ? "Hide password" : "Show password"
                      }
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-church-navy"
                    >
                      {showNewPw ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </FormField>

                <FormField
                  label="Confirm New Password"
                  htmlFor="set-confirm-pw"
                  required
                >
                  <div className="relative">
                    <input
                      id="set-confirm-pw"
                      type={showConfirmPw ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (passwordError) setPasswordError("");
                      }}
                      placeholder="Re-enter new password"
                      className={`${inputClassName} pr-11`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((prev) => !prev)}
                      aria-label={
                        showConfirmPw ? "Hide password" : "Show password"
                      }
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-church-navy"
                    >
                      {showConfirmPw ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </FormField>

                <button
                  type="submit"
                  disabled={savingPassword}
                  className="mt-1 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-6 text-sm font-semibold text-white hover:bg-church-navy-dark disabled:opacity-60 sm:w-auto sm:self-end"
                >
                  {savingPassword ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4 text-church-sky" />
                  )}
                  <span>Update Password</span>
                </button>
              </form>
            </div>
          </AccordionItem>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletePurposeTarget)}
        onClose={() => setDeletePurposeTarget(null)}
        onConfirm={handleDeletePurpose}
        title="Delete giving purpose"
        message={`Remove "${deletePurposeTarget?.name}" from giving purposes?`}
        confirmLabel="Remove"
        variant="danger"
        loading={deletingPurpose}
      />
    </div>
  );
}
