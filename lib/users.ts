import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import type { ApiEnvelope } from "@/lib/api";

/**
 * Admin user management (`GET/PATCH /api/admin/users`).
 * Confirmed against the live API's actual response shape — name/email live
 * under `profile`/`auth`, not at the top level.
 */

export type UserRole = "CITIZEN" | "LAWYER" | "ADMIN";
/**
 * Confirmed against the live API: the status filter only accepts these three
 * (uppercase on the wire). There is no pending/rejected user state — that
 * belongs to lawyer verification (see lib/verifications.ts), not this screen.
 */
export type UserStatus = "active" | "suspended" | "deleted";
export type UserStatusAction = "suspend" | "activate";

export interface AdminUser {
  id: number;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  auth: {
    email: string;
    phone: string | null;
    isVerified: boolean;
    lastLoginAt: string | null;
  };
  profile: {
    firstName: string | null;
    lastName: string | null;
    profileImageUrl: string | null;
    city: string | null;
  };
}

export function fullName(u: Pick<AdminUser, "profile" | "auth">): string {
  const split = `${u.profile.firstName ?? ""} ${u.profile.lastName ?? ""}`.trim();
  if (split) return split;
  if (u.auth.email) return u.auth.email.split("@")[0];
  return "Unnamed user";
}

/** The API sends status uppercase (e.g. "ACTIVE") — normalize for display/lookup. */
export function normalizeStatus(status: string): UserStatus {
  return status.toLowerCase() as UserStatus;
}

/**
 * `GET /api/users/:id` — the single-user detail screen. Confirmed against the
 * real backend contract: unlike the list endpoint above, this one is FLAT
 * (firstName/lastName/email sit at the top level, not under profile/auth).
 * Same shape for CITIZEN and LAWYER; the lawyer-only fields are null/empty
 * for a CITIZEN — branch the UI on `role`.
 */
export interface ProfessionalProfile {
  barCouncil: string | null;
  enrollmentNumber: string | null;
  enrollmentDate: string | null;
  enrollmentType: string | null;
  practiceAreas: string[];
  courtLevels: string[];
  languages: string[];
  consultationModes: string[];
  yearsOfPractice: number | null;
  education: string | null;
  experienceSummary: string | null;
  officeCity: string | null;
  officeProvince: string | null;
  officeAddress: string | null;
}

export type DocReviewStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface UserVerificationDocument {
  id: number;
  documentType: string;
  fileUrl: string;
  status: DocReviewStatus;
  rejectionReason: string | null;
  reviewedById: number | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioMedia {
  id: number;
  fileUrl: string;
  thumbnailUrl: string | null;
  mimeType: string | null;
  createdAt: string;
}

export interface PortfolioEntry {
  id: number;
  title: string | null;
  description: string | null;
  entryType: string;
  practiceArea: string | null;
  courtLevel: string | null;
  year: number | null;
  role: string | null;
  outcome: string | null;
  status: DocReviewStatus;
  rejectionReason: string | null;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  media: PortfolioMedia[];
}

export interface AdminUserDetail {
  id: number;
  uuid: string | null;
  /** Uppercase on the wire ("ACTIVE") — run through normalizeStatus() for display. */
  status: string;
  email: string;
  isVerified: boolean;
  firstName: string | null;
  lastName: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  mobile: string | null;
  phone: string | null;
  address: string | null;
  country: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  profileImageUrl: string | null;
  notificationStatus: boolean;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
  bio: string | null;
  licenseNumber: string | null;
  barCouncilRegNo: string | null;
  specialization: string | null;
  yearsOfExperience: number | null;
  verificationStatus: DocReviewStatus | null;
  isVerifiedBadge: boolean;
  professionalProfile: ProfessionalProfile | null;
  verificationDocuments: UserVerificationDocument[];
  portfolios: PortfolioEntry[];
}

export function fullNameFlat(u: { firstName: string | null; lastName: string | null; email: string }): string {
  const split = `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
  if (split) return split;
  if (u.email) return u.email.split("@")[0];
  return "Unnamed user";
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
  if (filters.status) qs.set("status", filters.status.toUpperCase());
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

  /** `GET /api/users/:id` — the detail screen, flat shape (see AdminUserDetail). */
  getById: (id: number) => apiFetch<AdminUserDetail>(`users/${id}`),
};
