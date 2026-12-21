import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import type { ApiEnvelope } from "@/lib/api";

/**
 * Lawyer verification queue (`/api/verifications/admin/*`).
 * One lawyer per row, each with one or more submitted documents
 * (license, bar council registration, etc.) reviewed independently.
 */

export type VerificationDocStatus = "PENDING" | "APPROVED" | "REJECTED";
export type LawyerVerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";

export interface VerificationDocument {
  id: number;
  type: string;
  fileUrl: string;
  status: VerificationDocStatus;
  rejectionReason: string | null;
  createdAt: string;
}

export interface PendingLawyer {
  lawyerId: number;
  firstName: string;
  lastName: string;
  email: string;
  verificationStatus: LawyerVerificationStatus;
  documents: VerificationDocument[];
  createdAt: string;
}

export interface VerificationListFilters {
  page?: number;
  limit?: number;
}

export const verificationsApi = {
  listPending: (filters: VerificationListFilters = {}): Promise<ApiEnvelope<PendingLawyer[]>> => {
    const qs = new URLSearchParams();
    qs.set("page", String(filters.page ?? 1));
    qs.set("limit", String(filters.limit ?? 20));
    return apiFetchEnvelope<PendingLawyer[]>(`verifications/admin/pending?${qs.toString()}`);
  },

  approveDocument: (documentId: number) =>
    apiFetch<VerificationDocument>(`verifications/admin/${documentId}/approve`, { method: "PATCH" }),

  rejectDocument: (documentId: number, reason: string) =>
    apiFetch<VerificationDocument>(`verifications/admin/${documentId}/reject`, {
      method: "PATCH",
      body: JSON.stringify({ reason }),
    }),

  setLawyerStatus: (lawyerId: number, status: LawyerVerificationStatus) =>
    apiFetch<PendingLawyer>(`verifications/admin/lawyers/${lawyerId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
};
