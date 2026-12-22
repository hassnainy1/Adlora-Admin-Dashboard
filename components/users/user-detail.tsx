"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastViewport, useToasts } from "@/components/ui/toast";
import { ArrowLeftIcon, DocumentIcon, ShieldIcon } from "@/components/icons";
import { ApiError, mediaUrl } from "@/lib/api";
import {
  usersApi,
  fullNameFlat,
  normalizeStatus,
  type AdminUserDetail,
  type UserVerificationDocument,
  type DocReviewStatus,
} from "@/lib/users";
import { verificationsApi } from "@/lib/verifications";
import { invalidate } from "@/lib/data-refresh";

const statusTone: Record<string, BadgeTone> = {
  active: "success",
  suspended: "danger",
  deleted: "neutral",
};

const docStatusTone: Record<DocReviewStatus, BadgeTone> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};

function Field({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div>
      <dt className="text-xs text-(--text-subtle)">{label}</dt>
      <dd className="mt-0.5 text-sm text-(--text)">{value}</dd>
    </div>
  );
}

export function UserDetail({ id }: { id: number }) {
  const [user, setUser] = useState<AdminUserDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyDocId, setBusyDocId] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<UserVerificationDocument | null>(null);
  const [reason, setReason] = useState("");
  const { toasts, notify, dismiss } = useToasts();

  const load = useCallback(async () => {
    try {
      const data = await usersApi.getById(id);
      setUser(data);
      setLoadError(null);
    } catch (err) {
      setUser(null);
      setLoadError(err instanceof ApiError ? err.message : "Failed to load user.");
    }
  }, [id]);

  useEffect(() => {
    // setState runs only after the fetch resolves — no render loop.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function patchDoc(docId: number, patch: Partial<UserVerificationDocument>) {
    setUser((prev) =>
      prev
        ? { ...prev, verificationDocuments: prev.verificationDocuments.map((d) => (d.id === docId ? { ...d, ...patch } : d)) }
        : prev,
    );
    invalidate("verifications");
  }

  async function approveDoc(doc: UserVerificationDocument) {
    setBusyDocId(doc.id);
    try {
      await verificationsApi.approveDocument(doc.id);
      patchDoc(doc.id, { status: "APPROVED", rejectionReason: null });
      notify(`${doc.documentType} approved.`, "success");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to approve document.", "danger");
    } finally {
      setBusyDocId(null);
    }
  }

  async function confirmReject() {
    if (!rejecting || !reason.trim()) return;
    setBusyDocId(rejecting.id);
    try {
      await verificationsApi.rejectDocument(rejecting.id, reason.trim());
      patchDoc(rejecting.id, { status: "REJECTED", rejectionReason: reason.trim() });
      notify(`${rejecting.documentType} rejected.`, "success");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to reject document.", "danger");
    } finally {
      setBusyDocId(null);
      setRejecting(null);
      setReason("");
    }
  }

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6 lg:p-8">
        <BackLink />
        <div className="flex items-center justify-between rounded-md border border-(--danger) bg-(--danger-soft) px-4 py-3 text-sm text-(--danger)">
          <span>{loadError}</span>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-6 lg:p-8">
        <BackLink />
        <Skeleton className="h-32 rounded-(--radius)" />
        <Skeleton className="h-48 rounded-(--radius)" />
      </div>
    );
  }

  const status = normalizeStatus(user.status);
  const name = fullNameFlat(user);
  const avatar = mediaUrl(user.profileImageUrl);
  const isLawyer = user.role === "LAWYER";

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
      <BackLink />

      <Card>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          {avatar ? (
            <img src={avatar} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-(--accent-soft) text-lg font-semibold text-(--accent)">
              {name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-semibold text-(--text)">{name}</h1>
              <Badge tone={user.role === "LAWYER" ? "accent" : user.role === "ADMIN" ? "neutral" : "info"}>
                {user.role}
              </Badge>
              <Badge tone={statusTone[status] ?? "neutral"}>{status}</Badge>
              {user.isVerified && <Badge tone="success">Email verified</Badge>}
              {isLawyer && user.isVerifiedBadge && (
                <Badge tone="success">
                  <ShieldIcon width={12} height={12} /> Verified lawyer
                </Badge>
              )}
            </div>
            <p className="mt-1 truncate text-sm text-(--text-muted)">{user.email}</p>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Contact & account" />
        <dl className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3">
          <Field label="Mobile" value={user.mobile} />
          <Field label="Phone" value={user.phone} />
          <Field label="Gender" value={user.gender} />
          <Field label="Date of birth" value={user.dateOfBirth ? new Date(user.dateOfBirth).toLocaleDateString() : null} />
          <Field label="Address" value={user.address} />
          <Field label="City" value={user.city} />
          <Field label="State" value={user.state} />
          <Field label="Country" value={user.country} />
          <Field label="Postal code" value={user.postalCode} />
          <Field label="Joined" value={new Date(user.createdAt).toLocaleDateString()} />
          <Field label="Last updated" value={new Date(user.updatedAt).toLocaleDateString()} />
        </dl>
      </Card>

      {isLawyer && (
        <>
          <Card>
            <CardHeader
              title="Professional profile"
              action={
                user.verificationStatus ? <Badge tone={docStatusTone[user.verificationStatus]}>{user.verificationStatus}</Badge> : undefined
              }
            />
            <dl className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3">
              <Field label="Specialization" value={user.specialization} />
              <Field label="License number" value={user.licenseNumber} />
              <Field label="Bar council reg. no." value={user.barCouncilRegNo} />
              <Field label="Years of experience" value={user.yearsOfExperience} />
              {user.professionalProfile && (
                <>
                  <Field label="Bar council" value={user.professionalProfile.barCouncil} />
                  <Field label="Enrollment number" value={user.professionalProfile.enrollmentNumber} />
                  <Field
                    label="Enrollment date"
                    value={user.professionalProfile.enrollmentDate ? new Date(user.professionalProfile.enrollmentDate).toLocaleDateString() : null}
                  />
                  <Field label="Enrollment type" value={user.professionalProfile.enrollmentType} />
                  <Field label="Years of practice" value={user.professionalProfile.yearsOfPractice} />
                  <Field label="Education" value={user.professionalProfile.education} />
                  <Field label="Office city" value={user.professionalProfile.officeCity} />
                  <Field label="Office province" value={user.professionalProfile.officeProvince} />
                  <Field label="Office address" value={user.professionalProfile.officeAddress} />
                  <Field label="Practice areas" value={user.professionalProfile.practiceAreas.join(", ") || null} />
                  <Field label="Court levels" value={user.professionalProfile.courtLevels.join(", ") || null} />
                  <Field label="Languages" value={user.professionalProfile.languages.join(", ") || null} />
                  <Field label="Consultation modes" value={user.professionalProfile.consultationModes.join(", ") || null} />
                </>
              )}
              <Field label="Bio" value={user.bio} />
              <Field label="Experience summary" value={user.professionalProfile?.experienceSummary} />
            </dl>
          </Card>

          <Card>
            <CardHeader title="Verification documents" />
            {user.verificationDocuments.length === 0 ? (
              <EmptyState icon={DocumentIcon} title="No documents submitted" />
            ) : (
              <div className="divide-y divide-(--border-subtle)">
                {user.verificationDocuments.map((doc) => {
                  const url = mediaUrl(doc.fileUrl);
                  const busy = busyDocId === doc.id;
                  return (
                    <div key={doc.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                      <a
                        href={url ?? undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-(--border) bg-(--surface-2) text-(--text-subtle) hover:border-(--accent)"
                      >
                        {url && /\.(png|jpe?g|webp)$/i.test(url) ? (
                          <img src={url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <DocumentIcon width={22} height={22} />
                        )}
                      </a>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-(--text)">{doc.documentType}</span>
                          <Badge tone={docStatusTone[doc.status]}>{doc.status}</Badge>
                        </div>
                        {doc.status === "REJECTED" && doc.rejectionReason && (
                          <p className="mt-0.5 truncate text-xs text-(--danger)">{doc.rejectionReason}</p>
                        )}
                        <p className="mt-0.5 text-xs text-(--text-subtle)">
                          Submitted {new Date(doc.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      {doc.status === "PENDING" && (
                        <div className="flex shrink-0 gap-2">
                          <Button size="sm" variant="secondary" disabled={busy} onClick={() => setRejecting(doc)}>
                            Reject
                          </Button>
                          <Button size="sm" variant="primary" disabled={busy} onClick={() => void approveDoc(doc)}>
                            {busy ? "…" : "Approve"}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Portfolio" subtitle="Case history the lawyer submitted" />
            {user.portfolios.length === 0 ? (
              <EmptyState icon={DocumentIcon} title="No portfolio entries" />
            ) : (
              <div className="divide-y divide-(--border-subtle)">
                {user.portfolios.map((entry) => (
                  <div key={entry.id} className="flex flex-col gap-2 px-5 py-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-(--text)">{entry.title ?? entry.entryType}</span>
                      <Badge tone={docStatusTone[entry.status]}>{entry.status}</Badge>
                      {entry.year && <span className="text-xs text-(--text-subtle)">{entry.year}</span>}
                    </div>
                    {entry.description && <p className="text-sm text-(--text-secondary)">{entry.description}</p>}
                    {entry.media.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-2">
                        {entry.media.map((m) => {
                          const murl = mediaUrl(m.thumbnailUrl ?? m.fileUrl);
                          return (
                            <a
                              key={m.id}
                              href={mediaUrl(m.fileUrl) ?? undefined}
                              target="_blank"
                              rel="noreferrer"
                              className="h-14 w-14 overflow-hidden rounded-md border border-(--border) bg-(--surface-2)"
                            >
                              {murl && <img src={murl} alt="" className="h-full w-full object-cover" />}
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      <Modal
        open={rejecting !== null}
        onClose={() => {
          setRejecting(null);
          setReason("");
        }}
        title="Reject document"
      >
        {rejecting && (
          <div className="space-y-4">
            <p className="text-sm text-(--text-secondary)">
              Rejecting <strong>{rejecting.documentType}</strong>. A reason is required — it is shown to the lawyer.
            </p>
            <label className="block text-sm font-medium text-(--text-secondary)">
              Reason
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                autoFocus
                placeholder="e.g. Document is illegible, or bar council number doesn't match records."
                className="mt-1.5 w-full rounded-md border border-(--border) bg-(--surface) px-3 py-2 text-sm text-(--text) placeholder:text-(--text-subtle) outline-none transition-colors focus:border-(--accent)"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setRejecting(null);
                  setReason("");
                }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={!reason.trim() || busyDocId === rejecting.id}
                onClick={() => void confirmReject()}
              >
                {busyDocId === rejecting.id ? "…" : "Reject document"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/users" className="inline-flex items-center gap-1.5 text-sm text-(--text-muted) hover:text-(--text)">
      <ArrowLeftIcon width={16} height={16} />
      Back to users
    </Link>
  );
}
