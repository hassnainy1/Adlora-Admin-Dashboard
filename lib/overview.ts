import { apiFetch } from "@/lib/api";

/**
 * Admin dashboard overview (`GET /api/admin/overview`).
 * A single snapshot call — no date range, no time series, just current counts.
 */

export interface OverviewStats {
  citizens: { total: number };
  lawyers: { total: number; verified: number; pendingVerification: number };
  portfolios: { pendingReview: number };
  content: { posts: number; reviews: number; conversations: number };
}

export const overviewApi = {
  get: () => apiFetch<OverviewStats>("admin/overview"),
};
