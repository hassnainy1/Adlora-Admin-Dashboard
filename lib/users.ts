import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import type { ApiEnvelope } from "@/lib/api";

/**
 * Admin user management (`GET/PATCH /api/admin/users`).
 */

export type UserRole = "CITIZEN" | "LAWYER" | "ADMIN";
export type UserStatus = "active" | "suspended" | "pending" | "rejected" | "deleted";
export type UserStatusAction = "suspend" | "activate" | "approve" | "reject";

export interface AdminUser {
  id: number;
  uuid: string | null;
  status: UserStatus;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isVerified: boolean;
  mobile?: string | null;
  createdAt: string;
  updatedAt: string;
}

export function fullName(u: Pick<AdminUser, "firstName" | "lastName">) {
  return `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() || "Unnamed user";
}

export interface UserListFilters {
  page?: number;
  limit?: number;
  search?: string;
  role?: UserRole;
  status?: UserStatus;
}

function buildQuery(filters: UserListFilters): URLSearchParams {
  const qs = new URLSearchParams();
  qs.set("page", String(filters.page ?? 1));
  qs.set("limit", String(filters.limit ?? 20));
  if (filters.search) qs.set("search", filters.search);
  if (filters.role) qs.set("role", filters.role);
  if (filters.status) qs.set("status", filters.status);
  return qs;
}

export const usersApi = {
  /** Server-paginated, filterable list for the Users screen. */
  listPaged: (filters: UserListFilters = {}): Promise<ApiEnvelope<AdminUser[]>> =>
    apiFetchEnvelope<AdminUser[]>(`admin/users?${buildQuery(filters).toString()}`),

  setStatus: (id: number, action: UserStatusAction) =>
    apiFetch<AdminUser>(`admin/users/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: action }),
    }),
};
