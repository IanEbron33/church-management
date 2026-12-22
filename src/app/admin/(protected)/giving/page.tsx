"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Banknote,
  HandCoins,
  Image as ImageIcon,
  Landmark,
  Loader2,
  Plus,
  Smartphone,
  Trash2,
  Upload,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  GivingPurpose,
  GivingRecord,
  Member,
  PaymentMethod,
} from "@/types/database";
import {
  formatDisplayDate,
  formatPaymentMethod,
  formatPeso,
  getTodayDateInput,
} from "@/lib/utils/format";
import { compressProofImage } from "@/lib/utils/compress-image";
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

const PAYMENT_OPTIONS: Array<{
  value: PaymentMethod;
  label: string;
  icon: typeof Banknote;
}> = [
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "gcash", label: "GCash", icon: Smartphone },
  { value: "bank_transfer", label: "Bank Transfer", icon: Landmark },
];

export default function GivingPage() {
  const { showToast } = useToast();
  const [records, setRecords] = useState<GivingRecord[]>([]);
  const [purposes, setPurposes] = useState<GivingPurpose[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [methodFilter, setMethodFilter] = useState<"all" | PaymentMethod>("all");

  // Wizard Modal state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Giving Form state (date auto-filled when modal opens)
  const [givingDate, setGivingDate] = useState(getTodayDateInput());
  const [donorMode, setDonorMode] = useState<"member" | "guest" | "anonymous">(
    "member"
  );
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [guestName, setGuestName] = useState("");
  const [purposeId, setPurposeId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [stepError, setStepError] = useState("");

  // Proof image viewer modal
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<GivingRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    setLoading(true);
    try {
      const [{ data: recRows }, { data: purposeRows }, { data: memberRows }] =
        await Promise.all([
          supabase
            .from("giving_records")
            .select("*")
            .order("giving_date", { ascending: false })
            .order("created_at", { ascending: false }),
          supabase
            .from("giving_purposes")
            .select("*")
            .eq("is_active", true)
            .order("name"),
          supabase.from("members").select("*").order("full_name"),
        ]);

      setRecords(recRows ?? []);
      setPurposes(purposeRows ?? []);
      setMembers(memberRows ?? []);
      if (purposeRows && purposeRows[0] && !purposeId) {
        setPurposeId(purposeRows[0].id);
      }
    } catch {
      showToast("Failed to load giving records.", "error");
    } finally {
      setLoading(false);
    }
  }, [purposeId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openWizard = () => {
    // Automatically populate current date whenever the form opens
    setGivingDate(getTodayDateInput());
    setDonorMode("member");
    setSelectedMemberId("");
    setGuestName("");
    setPurposeId(purposes[0]?.id ?? "");
    setAmount("");
    setPaymentMethod("cash");
    setReferenceNumber("");
    setProofFile(null);
    if (proofPreview) URL.revokeObjectURL(proofPreview);
    setProofPreview(null);
    setNotes("");
    setStepError("");
    setWizardOpen(true);
  };

  const handleFileChange = (file: File | null) => {
    if (proofPreview) URL.revokeObjectURL(proofPreview);
    setProofFile(file);
    setProofPreview(file ? URL.createObjectURL(file) : null);
    setStepError("");
  };

  const requiresProof =
    paymentMethod === "gcash" || paymentMethod === "bank_transfer";

  const resolvedDonorName = () => {
    if (donorMode === "anonymous") return "Anonymous";
    if (donorMode === "guest") return guestName.trim();
    return (
      members.find((m) => m.id === selectedMemberId)?.full_name ?? ""
    );
  };

  const handleSaveGiving = async () => {
    setSubmitting(true);
    const supabase = createClient();
    try {
      let proofPath: string | null = null;

      if (requiresProof && proofFile) {
        const compressed = await compressProofImage(proofFile);
        const ext = compressed.name.split(".").pop() || "jpg";
        const fileName = `${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${ext}`;
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("giving-proofs")
          .upload(fileName, compressed, {
            upsert: false,
            contentType: compressed.type || "image/jpeg",
          });
        if (uploadError) throw uploadError;
        proofPath = uploadData.path;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase.from("giving_records").insert({
        giving_date: givingDate,
        member_id: donorMode === "member" ? selectedMemberId || null : null,
        donor_name: resolvedDonorName() || "Anonymous",
        purpose_id: purposeId || null,
        amount: Number(amount),
        payment_method: paymentMethod,
        reference_number: referenceNumber.trim() || null,
        proof_image_path: proofPath,
        status: "verified",
        notes: notes.trim() || null,
        recorded_by: user?.id ?? null,
      });

      if (error) throw error;

      setWizardOpen(false);
      showToast("Giving record saved!", "success");
      await loadData();
    } catch {
      showToast("Could not save giving record. Check storage setup.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const openProofViewer = async (path: string) => {
    setViewerLoading(true);
    setViewerUrl(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.storage
        .from("giving-proofs")
        .createSignedUrl(path, 300);
      if (error || !data?.signedUrl) throw error;
      setViewerUrl(data.signedUrl);
    } catch {
      showToast("Could not load screenshot proof.", "error");
    } finally {
      setViewerLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      if (deleteTarget.proof_image_path) {
        await supabase.storage
          .from("giving-proofs")
          .remove([deleteTarget.proof_image_path]);
      }
      const { error } = await supabase
        .from("giving_records")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;

      setDeleteTarget(null);
      showToast("Giving record deleted.", "info");
      await loadData();
    } catch {
      showToast("Could not delete giving record.", "error");
    } finally {
      setDeleting(false);
    }
  };

  const purposeNameById = useMemo(() => {
    const map = new Map<string, string>();
    purposes.forEach((p) => map.set(p.id, p.name));
    return map;
  }, [purposes]);

  const filteredRecords = useMemo(() => {
    return methodFilter === "all"
      ? records
      : records.filter((r) => r.payment_method === methodFilter);
  }, [records, methodFilter]);

  const totalAmount = useMemo(
    () => filteredRecords.reduce((sum, r) => sum + Number(r.amount || 0), 0),
    [filteredRecords]
  );

  const wizardSteps: WizardStep[] = [
    {
      id: "donor",
      title: "Donor & Date",
      description: "Today's date is filled automatically when the form opens.",
      validate: () => {
        if (!givingDate) {
          setStepError("Please select a date.");
          return false;
        }
        if (donorMode === "member" && !selectedMemberId) {
          setStepError("Please select a member, or choose Guest / Anonymous.");
          return false;
        }
        if (donorMode === "guest" && !guestName.trim()) {
          setStepError("Please enter the donor's name.");
          return false;
        }
        setStepError("");
        return true;
      },
      content: (
        <>
          <FormField label="Date" htmlFor="giving-date" required>
            <DatePicker
              id="giving-date"
              value={givingDate}
              onChange={setGivingDate}
              placeholder="Select date"
            />
          </FormField>

          <FormField label="Donor Type" required>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "member", label: "Member" },
                  { id: "guest", label: "Guest" },
                  { id: "anonymous", label: "Anonymous" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setDonorMode(opt.id);
                    setStepError("");
                  }}
                  className={`min-h-[42px] rounded-xl border text-xs font-semibold sm:text-sm ${
                    donorMode === opt.id
                      ? "border-church-navy bg-church-navy text-white"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </FormField>

          {donorMode === "member" && (
            <FormField
              label="Select Member"
              htmlFor="giving-member"
              required
              error={stepError}
            >
              <CustomSelect
                id="giving-member"
                value={selectedMemberId}
                onChange={(val) => {
                  setSelectedMemberId(val);
                  setStepError("");
                }}
                placeholder="Choose a member..."
                searchable
                searchPlaceholder="Search member name..."
                options={members.map((m) => ({
                  value: m.id,
                  label: m.full_name,
                  sublabel: m.status.charAt(0).toUpperCase() + m.status.slice(1),
                }))}
              />
            </FormField>
          )}

          {donorMode === "guest" && (
            <FormField
              label="Guest Name"
              htmlFor="giving-guest"
              required
              error={stepError}
            >
              <input
                id="giving-guest"
                type="text"
                value={guestName}
                onChange={(e) => {
                  setGuestName(e.target.value);
                  setStepError("");
                }}
                placeholder="Enter donor name"
                className={inputClassName}
              />
            </FormField>
          )}
        </>
      ),
    },
    {
      id: "details",
      title: "Purpose & Amount",
      description: "Choose the purpose of the gift and enter the amount in PHP.",
      validate: () => {
        if (!purposeId) {
          setStepError("Please choose a giving purpose.");
          return false;
        }
        const num = Number(amount);
        if (!amount || Number.isNaN(num) || num <= 0) {
          setStepError("Please enter a valid amount greater than 0.");
          return false;
        }
        setStepError("");
        return true;
      },
      content: (
        <>
          <FormField label="Purpose" required>
            <div className="flex flex-wrap gap-2">
              {purposes.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPurposeId(p.id);
                    setStepError("");
                  }}
                  className={`min-h-[40px] rounded-full border px-4 text-sm font-medium transition-colors ${
                    purposeId === p.id
                      ? "border-church-sky bg-church-sky text-white"
                      : "border-slate-200 bg-white text-church-navy hover:bg-church-ice"
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </FormField>

          <FormField
            label="Amount (₱ PHP)"
            htmlFor="giving-amount"
            required
            error={stepError}
          >
            <input
              id="giving-amount"
              type="number"
              inputMode="decimal"
              min="1"
              step="0.01"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setStepError("");
              }}
              placeholder="0.00"
              className={inputClassName}
            />
          </FormField>

          <FormField label="Notes (Optional)" htmlFor="giving-notes">
            <textarea
              id="giving-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note or dedication"
              className={textareaClassName}
            />
          </FormField>
        </>
      ),
    },
    {
      id: "payment",
      title: "Payment & Proof",
      description:
        "GCash and Bank Transfer require uploading a screenshot as proof of payment.",
      validate: () => {
        if (requiresProof && !proofFile) {
          setStepError(
            `Please upload a screenshot for ${formatPaymentMethod(paymentMethod)}.`
          );
          return false;
        }
        setStepError("");
        return true;
      },
      content: (
        <>
          <FormField label="Payment Method" required>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_OPTIONS.map(({ value, label, icon: Icon }) => {
                const active = paymentMethod === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setPaymentMethod(value);
                      setStepError("");
                    }}
                    className={`flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-xl border p-2 text-xs font-semibold transition-colors ${
                      active
                        ? "border-church-navy bg-church-navy text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-church-ice"
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${active ? "text-church-sky" : "text-slate-400"}`}
                    />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </FormField>

          {requiresProof && (
            <>
              <FormField label="Reference Number (Optional)" htmlFor="giving-ref">
                <input
                  id="giving-ref"
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="Enter GCash / Bank ref number"
                  className={inputClassName}
                />
              </FormField>

              <FormField
                label="Payment Screenshot"
                htmlFor="giving-proof"
                required
                error={stepError}
                hint="Upload a clear screenshot or take a photo of the receipt."
              >
                <label
                  htmlFor="giving-proof"
                  className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-church-ice-border bg-white px-4 py-6 text-center transition-colors hover:border-church-sky"
                >
                  {proofPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={proofPreview}
                      alt="Payment proof preview"
                      className="max-h-44 rounded-xl object-contain"
                    />
                  ) : (
                    <>
                      <Upload className="h-6 w-6 text-church-sky" />
                      <span className="text-xs font-semibold text-church-navy">
                        Tap to upload screenshot
                      </span>
                    </>
                  )}
                  <input
                    id="giving-proof"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) =>
                      handleFileChange(e.target.files?.[0] ?? null)
                    }
                  />
                </label>
              </FormField>
            </>
          )}
        </>
      ),
    },
    {
      id: "review",
      title: "Review & Submit",
      description: "Verify all details before saving this giving record.",
      content: (
        <div className="flex flex-col gap-3">
          <dl className="divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white text-sm">
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-slate-500">Date</dt>
              <dd className="font-medium text-church-navy">
                {formatDisplayDate(givingDate)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-slate-500">Donor</dt>
              <dd className="font-semibold text-church-navy">
                {resolvedDonorName() || "Anonymous"}
              </dd>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-slate-500">Purpose</dt>
              <dd className="text-church-navy">
                {purposeNameById.get(purposeId) ?? "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-slate-500">Amount</dt>
              <dd className="text-base font-bold text-church-navy">
                {formatPeso(Number(amount || 0))}
              </dd>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3">
              <dt className="text-slate-500">Method</dt>
              <dd className="font-medium text-church-navy">
                {formatPaymentMethod(paymentMethod)}
              </dd>
            </div>
            {referenceNumber && (
              <div className="flex justify-between gap-4 px-4 py-3">
                <dt className="text-slate-500">Reference #</dt>
                <dd className="text-church-navy">{referenceNumber}</dd>
              </div>
            )}
          </dl>

          {proofPreview && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={proofPreview}
                alt="Proof preview"
                className="mx-auto max-h-40 rounded-lg object-contain"
              />
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-church-sky">
            Finance
          </p>
          <h1 className="text-xl font-bold tracking-tight text-church-navy sm:text-2xl">
            Giving &amp; Offerings
          </h1>
        </div>
        <button
          type="button"
          onClick={openWizard}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-church-navy px-5 text-sm font-semibold text-white hover:bg-church-navy-dark sm:w-auto"
        >
          <Plus className="h-4 w-4 text-church-sky" />
          <span>Record Giving</span>
        </button>
      </div>

      {/* Summary & Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Total ({methodFilter === "all" ? "All Methods" : formatPaymentMethod(methodFilter)})
          </p>
          <p className="text-2xl font-bold text-church-navy">
            {formatPeso(totalAmount)}
          </p>
        </div>

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {(["all", "cash", "gcash", "bank_transfer"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                methodFilter === m
                  ? "bg-church-navy text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-church-ice"
              }`}
            >
              {m === "all" ? "All" : formatPaymentMethod(m)}
            </button>
          ))}
        </div>
      </div>

      {/* Records */}
      {loading ? (
        <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
          <Loader2 className="h-6 w-6 animate-spin text-church-sky" />
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <HandCoins className="h-8 w-8 text-church-sky" />
          <p className="mt-3 text-sm font-semibold text-church-navy">
            No giving records yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tap &ldquo;Record Giving&rdquo; to open the step-by-step form.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredRecords.map((rec) => (
            <div
              key={rec.id}
              className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-church-navy">
                    {rec.donor_name}
                  </p>
                  <span className="rounded-full bg-church-ice px-2.5 py-0.5 text-[11px] font-semibold text-church-navy">
                    {rec.purpose_id ? purposeNameById.get(rec.purpose_id) ?? "Giving" : "Giving"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {formatDisplayDate(rec.giving_date)} &middot;{" "}
                  {formatPaymentMethod(rec.payment_method)}
                  {rec.reference_number ? ` · Ref: ${rec.reference_number}` : ""}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2.5 sm:border-t-0 sm:pt-0">
                <span className="text-base font-bold text-church-navy">
                  {formatPeso(Number(rec.amount))}
                </span>
                <div className="flex items-center gap-1">
                  {rec.proof_image_path && (
                    <button
                      type="button"
                      onClick={() => openProofViewer(rec.proof_image_path!)}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-church-ice px-2.5 text-xs font-medium text-church-navy hover:bg-church-ice-border/60"
                    >
                      <ImageIcon className="h-3.5 w-3.5 text-church-sky" />
                      <span>Proof</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rec)}
                    aria-label="Delete giving record"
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

      {/* Multi-step Giving Wizard Modal */}
      <Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title="Record Giving"
        description="Follow each step to record a cash, GCash, or bank transfer gift."
        size="md"
      >
        <WizardForm
          steps={wizardSteps}
          onSubmit={handleSaveGiving}
          submitting={submitting}
          submitLabel="Submit Giving"
          onCancel={() => setWizardOpen(false)}
        />
      </Modal>

      {/* Proof Screenshot Lightbox Modal */}
      <Modal
        open={viewerLoading || Boolean(viewerUrl)}
        onClose={() => {
          setViewerUrl(null);
          setViewerLoading(false);
        }}
        title="Payment Screenshot Proof"
        size="md"
      >
        {viewerLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-church-sky" />
          </div>
        ) : viewerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={viewerUrl}
            alt="Payment screenshot proof"
            className="mx-auto max-h-[65dvh] rounded-xl object-contain"
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete giving record"
        message={`Delete the ${formatPeso(Number(deleteTarget?.amount ?? 0))} record from "${deleteTarget?.donor_name}"?`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
