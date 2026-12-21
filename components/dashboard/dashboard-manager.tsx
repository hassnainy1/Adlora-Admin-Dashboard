"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard, type Stat } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import {
  UsersIcon,
  VerificationIcon,
  ClockIcon,
  DocumentIcon,
  ModerationIcon,
  MessageIcon,
  StarIcon,
  ShieldIcon,
} from "@/components/icons";
import { ApiError } from "@/lib/api";
import { overviewApi, type OverviewStats } from "@/lib/overview";

export function DashboardManager() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setStats(await overviewApi.get());
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load the overview.");
    }
  }, []);

  useEffect(() => {
    // setState runs only after the fetch resolves — no render loop.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const platformStats: Stat[] | null = stats
    ? [
        { label: "Citizens", value: stats.citizens.total.toLocaleString(), icon: UsersIcon, accent: "blue" },
        { label: "Lawyers", value: stats.lawyers.total.toLocaleString(), icon: ShieldIcon, accent: "violet" },
        {
          label: "Verified lawyers",
          value: stats.lawyers.verified.toLocaleString(),
          icon: VerificationIcon,
          accent: "emerald",
        },
      ]
    : null;

  const attentionStats: Stat[] | null = stats
    ? [
        {
          label: "Pending verifications",
          value: stats.lawyers.pendingVerification.toLocaleString(),
          icon: ClockIcon,
          accent: "amber",
        },
        {
          label: "Pending portfolios",
          value: stats.portfolios.pendingReview.toLocaleString(),
          icon: DocumentIcon,
          accent: "amber",
        },
      ]
    : null;

  const contentStats: Stat[] | null = stats
    ? [
        { label: "Posts", value: stats.content.posts.toLocaleString(), icon: ModerationIcon, accent: "cyan" },
        { label: "Reviews", value: stats.content.reviews.toLocaleString(), icon: StarIcon, accent: "cyan" },
        {
          label: "Conversations",
          value: stats.content.conversations.toLocaleString(),
          icon: MessageIcon,
          accent: "cyan",
        },
      ]
    : null;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 p-4 sm:p-6 lg:p-8">
      <PageHeader title="Overview" subtitle="Platform snapshot and items that need your attention" />

      {error && (
        <div className="flex items-center justify-between rounded-md border border-(--danger) bg-(--danger-soft) px-4 py-3 text-sm text-(--danger)">
          <span>{error}</span>
          <Button variant="secondary" size="sm" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}

      {!error && (
        <>
          <section className="space-y-3">
            <h2 className="text-xs font-semibold tracking-wider text-(--text-muted) uppercase">
              Needs your action
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {attentionStats ? (
                <>
                  <Link href="/verifications" className="block">
                    <StatCard {...attentionStats[0]} />
                  </Link>
                  <StatCard {...attentionStats[1]} />
                </>
              ) : (
                <StatCardSkeletons count={2} />
              )}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-xs font-semibold tracking-wider text-(--text-muted) uppercase">
              Platform
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {platformStats ? (
                platformStats.map((s) => <StatCard key={s.label} {...s} />)
              ) : (
                <StatCardSkeletons count={3} />
              )}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-xs font-semibold tracking-wider text-(--text-muted) uppercase">
              Content
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {contentStats ? (
                contentStats.map((s) => <StatCard key={s.label} {...s} />)
              ) : (
                <StatCardSkeletons count={3} />
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function StatCardSkeletons({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="glass animate-pulse rounded-(--radius) p-5">
          <div className="h-3 w-24 rounded bg-(--surface-2)" />
          <div className="mt-4 h-7 w-20 rounded bg-(--surface-2)" />
        </div>
      ))}
    </>
  );
}
