"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastViewport, useToasts } from "@/components/ui/toast";
import { DocumentIcon, VerificationIcon } from "@/components/icons";
import { ApiError, mediaUrl } from "@/lib/api";
import type { Pagination } from "@/lib/api";
import {
  verificationsApi,
  type PendingLawyer,
  type VerificationDocument,
  type VerificationDocStatus,
  type LawyerVerificationStatus,
} from "@/lib/verifications";
import { invalidate } from "@/lib/data-refresh";
import { cn } from "@/lib/cn";

const LIMIT = 10;

const docStatusTone: Record<VerificationDocStatus, BadgeTone> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};

export function VerificationQueue() {
  const [items, setItems] = useState<PendingLawyer[] | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [busyDocId, setBusyDocId] = useState<number | null>(null);
  const [busyLawyerId, setBusyLawyerId] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<{ lawyer: PendingLawyer; doc: VerificationDocument } | null>(null);
  const [reason, setReason] = useState("");
  const { toasts, notify, dismiss } = useToasts();

  const load = useCallback(async () => {
    try {
      const res = await verificationsApi.listPending({ page, limit: LIMIT });
      setItems(res.data);
      setPagination(res.pagination ?? null);
      setLoadError(null);
    } catch (err) {
      setItems([]);
      setLoadError(err instanceof ApiError ? err.message : "Failed to load pending verifications.");
    }
  }, [page]);

  useEffect(() => {
    // setState runs only after the fetch resolves — no render loop.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function patchDoc(lawyerId: number, docId: number, patch: Partial<VerificationDocument>) {
    setItems((prev) =>
      (prev ?? []).map((l) =>
        l.lawyerId === lawyerId
          ? { ...l, documents: l.documents.map((d) => (d.id === docId ? { ...d, ...patch } : d)) }
          : l,
      ),
    );
    invalidate("verifications");
  }

  async function approveDoc(lawyer: PendingLawyer, doc: VerificationDocument) {
    setBusyDocId(doc.id);
    try {
      const updated = await verificationsApi.approveDocument(doc.id);
      patchDoc(lawyer.lawyerId, doc.id, updated);
      notify(`${doc.type} approved for ${lawyer.firstName} ${lawyer.lastName}.`, "success");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to approve document.", "danger");
    } finally {
      setBusyDocId(null);
    }
  }

  async function setLawyerStatus(lawyer: PendingLawyer, status: LawyerVerificationStatus) {
    setBusyLawyerId(lawyer.lawyerId);
    try {
      await verificationsApi.setLawyerStatus(lawyer.lawyerId, status);
      setItems((prev) => (prev ?? []).filter((l) => l.lawyerId !== lawyer.lawyerId));
      invalidate("verifications");
      notify(
        `${lawyer.firstName} ${lawyer.lastName} marked ${status === "VERIFIED" ? "verified" : "rejected"}.`,
        "success",
      );
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to update lawyer status.", "danger");
    } finally {
      setBusyLawyerId(null);
    }
  }

  async function confirmReject() {
    if (!rejecting || !reason.trim()) return;
    setBusyDocId(rejecting.doc.id);
    try {
      const updated = await verificationsApi.rejectDocument(rejecting.doc.id, reason.trim());
      patchDoc(rejecting.lawyer.lawyerId, rejecting.doc.id, updated);
      notify(`${rejecting.doc.type} rejected for ${rejecting.lawyer.firstName} ${rejecting.lawyer.lastName}.`, "success");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to reject document.", "danger");
    } finally {
      setBusyDocId(null);
      setRejecting(null);
      setReason("");
    }
  }

  const loading = items === null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Lawyer Verification"
        subtitle={
          loading
            ? "Loading…"
            : pagination
              ? `${pagination.total} lawyer${pagination.total === 1 ? "" : "s"} awaiting review`
              : undefined
        }
      />

      {loadError && (
        <div className="flex items-center justify-between rounded-md border border-(--danger) bg-(--danger-soft) px-4 py-3 text-sm text-(--danger)">
          <span>{loadError}</span>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}

      {!loadError && (
        <>
          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-48 rounded-(--radius)" />
              ))}
            </div>
          ) : items && items.length === 0 ? (
            <Card>
              <EmptyState
                icon={VerificationIcon}
                title="Queue is clear"
                description="No lawyers are waiting on verification right now."
              />
            </Card>
          ) : (
            <div className="space-y-4">
              {(items ?? []).map((lawyer) => (
                <LawyerCard
                  key={lawyer.lawyerId}
                  lawyer={lawyer}
                  busyDocId={busyDocId}
                  busyLawyer={busyLawyerId === lawyer.lawyerId}
                  onApprove={(doc) => void approveDoc(lawyer, doc)}
                  onReject={(doc) => setRejecting({ lawyer, doc })}
                  onVerifyLawyer={() => void setLawyerStatus(lawyer, "VERIFIED")}
                  onRejectLawyer={() => void setLawyerStatus(lawyer, "REJECTED")}
                />
              ))}
            </div>
          )}

          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-(--text-muted)">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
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
              Rejecting <strong>{rejecting.doc.type}</strong> for {rejecting.lawyer.firstName}{" "}
              {rejecting.lawyer.lastName}. A reason is required — it is shown to the lawyer.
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
                disabled={!reason.trim() || busyDocId === rejecting.doc.id}
                onClick={() => void confirmReject()}
              >
                {busyDocId === rejecting.doc.id ? "…" : "Reject document"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}

function LawyerCard({
  lawyer,
  busyDocId,
  busyLawyer,
  onApprove,
  onReject,
  onVerifyLawyer,
  onRejectLawyer,
}: {
  lawyer: PendingLawyer;
  busyDocId: number | null;
  busyLawyer: boolean;
  onApprove: (doc: VerificationDocument) => void;
  onReject: (doc: VerificationDocument) => void;
  onVerifyLawyer: () => void;
  onRejectLawyer: () => void;
}) {
  const allApproved = lawyer.documents.every((d) => d.status === "APPROVED");

  return (
    <Card glass>
      <CardHeader
        title={`${lawyer.firstName} ${lawyer.lastName}`.trim() || `Lawyer #${lawyer.lawyerId}`}
        subtitle={lawyer.email}
        action={<Badge tone="warning">{lawyer.verificationStatus}</Badge>}
      />
      <div className="divide-y divide-(--border-subtle)">
        {lawyer.documents.map((doc) => {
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
                  <span className="font-medium text-(--text)">{doc.type}</span>
                  <Badge tone={docStatusTone[doc.status]}>{doc.status}</Badge>
                </div>
                {doc.status === "REJECTED" && doc.rejectionReason && (
                  <p className="mt-0.5 truncate text-xs text-(--danger)">{doc.rejectionReason}</p>
                )}
                <p className={cn("mt-0.5 text-xs text-(--text-subtle)", doc.status === "REJECTED" && "hidden")}>
                  Submitted {new Date(doc.createdAt).toLocaleDateString()}
                </p>
              </div>

              {doc.status === "PENDING" && (
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" variant="secondary" disabled={busy} onClick={() => onReject(doc)}>
                    Reject
                  </Button>
                  <Button size="sm" variant="primary" disabled={busy} onClick={() => onApprove(doc)}>
                    {busy ? "…" : "Approve"}
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-(--border-subtle) px-5 py-3.5">
        <p className="text-xs text-(--text-subtle)">
          {allApproved
            ? "All documents approved — ready to verify this lawyer."
            : "Approve every document before verifying this lawyer."}
        </p>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="secondary" disabled={busyLawyer} onClick={onRejectLawyer}>
            Reject lawyer
          </Button>
          <Button size="sm" variant="primary" disabled={busyLawyer || !allApproved} onClick={onVerifyLawyer}>
            {busyLawyer ? "…" : "Verify lawyer"}
          </Button>
        </div>
      </div>
    </Card>
  );
}
