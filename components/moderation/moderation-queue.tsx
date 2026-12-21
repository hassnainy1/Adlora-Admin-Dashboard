"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastViewport, useToasts } from "@/components/ui/toast";
import { FlagIcon, MessageIcon, TrashIcon } from "@/components/icons";
import { ApiError, mediaUrl } from "@/lib/api";
import type { Pagination } from "@/lib/api";
import { moderationApi, type ReportedPost } from "@/lib/moderation";
import { invalidate } from "@/lib/data-refresh";

const LIMIT = 10;

export function ModerationQueue() {
  const [items, setItems] = useState<ReportedPost[] | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<ReportedPost | null>(null);
  const { toasts, notify, dismiss } = useToasts();

  const load = useCallback(async () => {
    try {
      const res = await moderationApi.listReportedPosts({ page, limit: LIMIT });
      setItems(res.data);
      setPagination(res.pagination ?? null);
      setLoadError(null);
    } catch (err) {
      setItems([]);
      setLoadError(err instanceof ApiError ? err.message : "Failed to load reported posts.");
    }
  }, [page]);

  useEffect(() => {
    // setState runs only after the fetch resolves — no render loop.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function removeFromList(id: number) {
    setItems((prev) => (prev ?? []).filter((p) => p.id !== id));
    invalidate("moderation");
  }

  async function approve(post: ReportedPost) {
    setBusyId(post.id);
    try {
      await moderationApi.action(post.id, "approve");
      removeFromList(post.id);
      notify("Post approved and cleared from the queue.", "success");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to approve post.", "danger");
    } finally {
      setBusyId(null);
    }
  }

  async function reject(post: ReportedPost) {
    setBusyId(post.id);
    try {
      await moderationApi.action(post.id, "reject");
      removeFromList(post.id);
      notify("Post rejected and cleared from the queue.", "success");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to reject post.", "danger");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setBusyId(deleting.id);
    try {
      await moderationApi.action(deleting.id, "delete");
      removeFromList(deleting.id);
      notify("Post deleted.", "success");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to delete post.", "danger");
    } finally {
      setBusyId(null);
      setDeleting(null);
    }
  }

  const loading = items === null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Post Moderation"
        subtitle={
          loading
            ? "Loading…"
            : pagination
              ? `${pagination.total} reported ${pagination.total === 1 ? "post" : "posts"}`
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
                <Skeleton key={i} className="h-40 rounded-(--radius)" />
              ))}
            </div>
          ) : items && items.length === 0 ? (
            <Card>
              <EmptyState
                icon={FlagIcon}
                title="Queue is clear"
                description="No reported posts need review right now."
              />
            </Card>
          ) : (
            <div className="space-y-4">
              {(items ?? []).map((post) => (
                <ReportedPostCard
                  key={post.id}
                  post={post}
                  busy={busyId === post.id}
                  onApprove={() => void approve(post)}
                  onReject={() => void reject(post)}
                  onDelete={() => setDeleting(post)}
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

      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Delete this post?">
        {deleting && (
          <div className="space-y-4">
            <p className="text-sm text-(--text-secondary)">
              This permanently removes the post by <strong>{deleting.authorName}</strong>. This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setDeleting(null)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" disabled={busyId === deleting.id} onClick={() => void confirmDelete()}>
                {busyId === deleting.id ? "…" : "Delete post"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}

function ReportedPostCard({
  post,
  busy,
  onApprove,
  onReject,
  onDelete,
}: {
  post: ReportedPost;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onDelete: () => void;
}) {
  const media = mediaUrl(post.mediaUrl);

  return (
    <Card glass className="p-5">
      <div className="flex flex-col gap-4 sm:flex-row">
        {media && (
          <img
            src={media}
            alt=""
            className="h-28 w-full shrink-0 rounded-md object-cover sm:h-24 sm:w-24"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="danger">
              <FlagIcon width={12} height={12} /> {post.reportCount} {post.reportCount === 1 ? "report" : "reports"}
            </Badge>
            {post.reportReason && <Badge tone="neutral">{post.reportReason}</Badge>}
          </div>
          <p className="mt-2 text-sm text-(--text)">{post.content ?? "(no text content)"}</p>
          <p className="mt-1.5 text-xs text-(--text-subtle)">
            by {post.authorName} · posted {new Date(post.createdAt).toLocaleDateString()}
          </p>
          {post.reporters.length > 0 && (
            <p className="mt-1 flex items-center gap-1 text-xs text-(--text-subtle)">
              <MessageIcon width={12} height={12} />
              Reported by {post.reporters.map((r) => `${r.firstName} ${r.lastName}`.trim()).join(", ")}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2 border-t border-(--border-subtle) pt-4">
        <Button size="sm" variant="secondary" disabled={busy} onClick={onDelete}>
          <TrashIcon width={14} height={14} /> Delete
        </Button>
        <Button size="sm" variant="danger" disabled={busy} onClick={onReject}>
          Reject
        </Button>
        <Button size="sm" variant="primary" disabled={busy} onClick={onApprove}>
          {busy ? "…" : "Approve"}
        </Button>
      </div>
    </Card>
  );
}
