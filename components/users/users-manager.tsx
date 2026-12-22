"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/ui/page-header";
import { Table, THead, TH, TBody, TR, TD } from "@/components/ui/table";
import { ToastViewport, useToasts } from "@/components/ui/toast";
import { UsersIcon, SearchIcon } from "@/components/icons";
import { ApiError, mediaUrl } from "@/lib/api";
import type { Pagination } from "@/lib/api";
import {
  usersApi,
  fullName,
  normalizeStatus,
  type AdminUser,
  type UserRole,
  type UserStatus,
  type UserStatusAction,
} from "@/lib/users";
import { cn } from "@/lib/cn";

const LIMIT = 20;

const statusTone: Record<UserStatus, BadgeTone> = {
  active: "success",
  suspended: "danger",
  deleted: "neutral",
};

const roleTone: Record<UserRole, BadgeTone> = {
  CITIZEN: "info",
  LAWYER: "accent",
  ADMIN: "neutral",
};

const STATUS_TABS: { value: UserStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "deleted", label: "Deleted" },
];

/** No "Admins" tab — this is the one admin account (yours), not something to moderate here. */
const ROLE_TABS: { value: UserRole | "all"; label: string }[] = [
  { value: "all", label: "All roles" },
  { value: "CITIZEN", label: "Citizens" },
  { value: "LAWYER", label: "Lawyers" },
];

function initials(u: AdminUser) {
  const name = fullName(u);
  const parts = name.split(" ").filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0]?.slice(0, 2) ?? "?").toUpperCase();
}

/** suspend is punitive — confirm before firing. */
const CONFIRM_REQUIRED: UserStatusAction[] = ["suspend"];

export function UsersManager() {
  const [items, setItems] = useState<AdminUser[] | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<UserStatus | "all">("all");
  const [roleFilter, setRoleFilter] = useState<UserRole | "all">("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirming, setConfirming] = useState<{ user: AdminUser; action: UserStatusAction; label: string } | null>(
    null,
  );
  const { toasts, notify, dismiss } = useToasts();

  // Debounce the search box into the actual filter used for fetching.
  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [q]);

  const filters = useMemo(
    () => ({
      page,
      limit: LIMIT,
      search: search || undefined,
      role: roleFilter === "all" ? undefined : roleFilter,
      status: statusFilter === "all" ? undefined : statusFilter,
    }),
    [page, search, statusFilter, roleFilter],
  );

  const load = useCallback(async () => {
    try {
      const res = await usersApi.listPaged(filters);
      // This screen manages citizens and lawyers — there's only one admin
      // account (yours), so it never belongs in this list. The API also
      // sends status uppercase ("ACTIVE") — normalize it for display/lookup.
      setItems(
        res.data
          .filter((u) => u.role !== "ADMIN")
          .map((u) => ({ ...u, status: normalizeStatus(u.status) })),
      );
      setPagination(res.pagination ?? null);
      setLoadError(null);
    } catch (err) {
      setItems([]);
      setLoadError(err instanceof ApiError ? err.message : "Failed to load users.");
    }
  }, [filters]);

  useEffect(() => {
    // setState runs only after the fetch resolves — no render loop.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  function updateResult(updated: AdminUser) {
    setItems((prev) =>
      (prev ?? []).map((u) => (u.id === updated.id ? { ...updated, status: normalizeStatus(updated.status) } : u)),
    );
  }

  async function runAction(user: AdminUser, action: UserStatusAction) {
    setBusyId(user.id);
    try {
      const updated = await usersApi.setStatus(user.id, action);
      updateResult(updated);
      notify(`${fullName(user)} was ${PAST_TENSE[action]}.`, "success");
    } catch (err) {
      notify(err instanceof ApiError ? err.message : "Failed to update user.", "danger");
    } finally {
      setBusyId(null);
      setConfirming(null);
    }
  }

  function requestAction(user: AdminUser, action: UserStatusAction, label: string) {
    if (CONFIRM_REQUIRED.includes(action)) {
      setConfirming({ user, action, label });
    } else {
      void runAction(user, action);
    }
  }

  const loading = items === null;
  const hasFilters = statusFilter !== "all" || roleFilter !== "all";

  function clearFilters() {
    setStatusFilter("all");
    setRoleFilter("all");
    setPage(1);
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Users"
        subtitle={
          loading
            ? "Loading…"
            : pagination
              ? `${pagination.total} ${pagination.total === 1 ? "user" : "users"}`
              : undefined
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 overflow-x-auto rounded-md border border-(--border) bg-(--surface) p-1">
            {STATUS_TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => {
                  setStatusFilter(t.value);
                  setPage(1);
                }}
                className={cn(
                  "shrink-0 rounded px-3 py-1.5 text-xs font-medium transition-colors",
                  statusFilter === t.value
                    ? "bg-(--accent) text-(--accent-foreground)"
                    : "text-(--text-muted) hover:bg-(--surface-2) hover:text-(--text)",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as UserRole | "all");
              setPage(1);
            }}
            className="h-9 rounded-md border border-(--border) bg-(--surface) px-2.5 text-xs font-medium text-(--text-secondary) outline-none transition-colors focus:border-(--accent)"
          >
            {ROLE_TABS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="relative max-w-xs lg:w-64">
          <SearchIcon
            width={16}
            height={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-(--text-subtle)"
          />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or email…"
            className="h-9 w-full rounded-md border border-(--border) bg-(--surface) pl-9 pr-3 text-sm text-(--text) placeholder:text-(--text-subtle) outline-none transition-colors focus:border-(--accent)"
          />
        </div>
      </div>

      {hasFilters && (
        <div>
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      )}

      {loadError && (
        <div className="flex items-center justify-between rounded-md border border-(--danger) bg-(--danger-soft) px-4 py-3 text-sm text-(--danger)">
          <span>{loadError}</span>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}

      <Card className="overflow-visible">
        {!loading && items && items.length === 0 ? (
          <EmptyState
            icon={UsersIcon}
            title="No users found"
            description={search || hasFilters ? "Try a different search or filter." : "No users yet."}
          />
        ) : (
          <Table>
            <THead>
              <TH>User</TH>
              <TH className="hidden sm:table-cell">Role</TH>
              <TH className="hidden sm:table-cell">Status</TH>
              <TH className="hidden lg:table-cell">Joined</TH>
              <TH className="text-right">Actions</TH>
            </THead>
            <TBody>
              {loading ? (
                <SkeletonRows />
              ) : (
                (items ?? []).map((u) => (
                  <UserRow
                    key={u.id}
                    user={u}
                    busy={busyId === u.id}
                    onAction={(action, label) => requestAction(u, action, label)}
                  />
                ))
              )}
            </TBody>
          </Table>
        )}
      </Card>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-(--text-muted)">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={pagination.page <= 1} onClick={() => setPage((p) => p - 1)}>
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

      <Modal open={confirming !== null} onClose={() => setConfirming(null)} title={confirming ? `${confirming.label}?` : ""}>
        {confirming && (
          <div className="space-y-4">
            <p className="text-sm text-(--text-secondary)">
              {confirming.label} {fullName(confirming.user)}
              {confirming.user.auth.email ? ` (${confirming.user.auth.email})` : ""}? This action can be reversed
              from this screen later.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setConfirming(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={busyId === confirming.user.id}
                onClick={() => void runAction(confirming.user, confirming.action)}
              >
                {busyId === confirming.user.id ? "…" : confirming.label}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}

/** Profile picture when the user has one, otherwise an initials placeholder. */
function UserAvatar({ user }: { user: AdminUser }) {
  const [broken, setBroken] = useState(false);
  const src = mediaUrl(user.profile.profileImageUrl);

  if (src && !broken) {
    return (
      <img
        src={src}
        alt=""
        onError={() => setBroken(true)}
        className="h-7 w-7 shrink-0 rounded-full object-cover sm:h-8 sm:w-8"
      />
    );
  }

  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-(--accent-soft) text-xs font-semibold text-(--accent) sm:h-8 sm:w-8">
      {initials(user)}
    </span>
  );
}

function UserRow({
  user,
  busy,
  onAction,
}: {
  user: AdminUser;
  busy: boolean;
  onAction: (action: UserStatusAction, label: string) => void;
}) {
  return (
      <TR>
        <TD>
          <Link href={`/users/${user.id}`} className="flex items-center gap-2 sm:gap-3">
            <UserAvatar user={user} />
            <div className="min-w-0 max-w-[9rem] sm:max-w-none">
              <div className="truncate font-medium text-(--text) hover:underline">{fullName(user)}</div>
              <div className="truncate text-xs text-(--text-subtle)">{user.auth.email}</div>
            </div>
          </Link>
          <div className="mt-1.5 flex items-center gap-1.5 sm:hidden">
            <Badge tone={roleTone[user.role]}>{user.role}</Badge>
            <Badge tone={statusTone[user.status] ?? "neutral"}>{user.status}</Badge>
          </div>
        </TD>
        <TD className="hidden sm:table-cell">
          <Badge tone={roleTone[user.role]}>{user.role}</Badge>
        </TD>
        <TD className="hidden sm:table-cell">
          <Badge tone={statusTone[user.status] ?? "neutral"}>{user.status}</Badge>
        </TD>
        <TD className="hidden lg:table-cell whitespace-nowrap text-(--text-muted)">
          {new Date(user.createdAt).toLocaleDateString()}
        </TD>
        <TD className="text-right">
          <div className="inline-flex gap-1.5">
            {user.status === "active" ? (
              <Button
                size="sm"
                variant="danger"
                disabled={busy}
                onClick={() => onAction("suspend", "Suspend")}
                className="h-7 px-2 text-[11px] sm:h-8 sm:px-3 sm:text-xs"
              >
                {busy ? "…" : "Suspend"}
              </Button>
            ) : user.status === "suspended" ? (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => onAction("activate", "Activate")}
                className="h-7 px-2 text-[11px] sm:h-8 sm:px-3 sm:text-xs"
              >
                {busy ? "…" : "Activate"}
              </Button>
            ) : (
              <span className="text-xs text-(--text-subtle)">—</span>
            )}
          </div>
        </TD>
      </TR>
  );
}

const PAST_TENSE: Record<UserStatusAction, string> = {
  suspend: "suspended",
  activate: "activated",
};

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 6 }, (_, i) => (
        <TR key={i}>
          <TD>
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-(--surface-2)" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-32 animate-pulse rounded bg-(--surface-2)" />
                <div className="h-3 w-40 animate-pulse rounded bg-(--surface-2)" />
              </div>
            </div>
          </TD>
          <TD className="hidden sm:table-cell"><div className="h-4 w-16 animate-pulse rounded bg-(--surface-2)" /></TD>
          <TD className="hidden sm:table-cell"><div className="h-4 w-16 animate-pulse rounded bg-(--surface-2)" /></TD>
          <TD className="hidden lg:table-cell"><div className="h-4 w-20 animate-pulse rounded bg-(--surface-2)" /></TD>
          <TD className="text-right"><div className="ml-auto h-8 w-20 animate-pulse rounded-md bg-(--surface-2)" /></TD>
        </TR>
      ))}
    </>
  );
}
