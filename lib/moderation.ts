import { apiFetch, apiFetchEnvelope } from "@/lib/api";
import type { ApiEnvelope } from "@/lib/api";

/**
 * Post moderation queue (`GET /api/admin/moderation/reported-posts`,
 * `PATCH /api/admin/moderation/posts/:id/:action`).
 */

export type ModerationAction = "approve" | "reject" | "delete";

export interface PostReporter {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
}

export interface ReportedPost {
  id: number;
  content: string | null;
  mediaUrl: string | null;
  authorName: string;
  reportReason: string | null;
  reportCount: number;
  reporters: PostReporter[];
  createdAt: string;
}

export interface ModerationListFilters {
  page?: number;
  limit?: number;
}

export const moderationApi = {
  listReportedPosts: (filters: ModerationListFilters = {}): Promise<ApiEnvelope<ReportedPost[]>> => {
    const qs = new URLSearchParams();
    qs.set("page", String(filters.page ?? 1));
    qs.set("limit", String(filters.limit ?? 20));
    return apiFetchEnvelope<ReportedPost[]>(`admin/moderation/reported-posts?${qs.toString()}`);
  },

  action: (id: number, action: ModerationAction) =>
    apiFetch<ReportedPost>(`admin/moderation/posts/${id}/${action}`, { method: "PATCH" }),
};
