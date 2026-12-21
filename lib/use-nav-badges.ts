"use client";

import { useEffect, useState } from "react";
import { moderationApi } from "@/lib/moderation";
import { verificationsApi } from "@/lib/verifications";
import { useRefreshOn } from "@/lib/data-refresh";

interface BadgeCounts {
  reportedPosts: number;
  pendingVerifications: number;
}

// Module-level singleton: the sidebar mounts twice (desktop + mobile drawer),
// so without sharing this state each fetch ran twice on every page load.
let state: BadgeCounts = { reportedPosts: 0, pendingVerifications: 0 };
let started = false;
const subscribers = new Set<(state: BadgeCounts) => void>();

function notify() {
  subscribers.forEach((fn) => fn(state));
}

function set(partial: Partial<BadgeCounts>) {
  state = { ...state, ...partial };
  notify();
}

function loadReportedPosts() {
  moderationApi
    .listReportedPosts({ page: 1, limit: 1 })
    .then((res) => set({ reportedPosts: res.pagination?.total ?? 0 }))
    .catch(() => {});
}

function loadPendingVerifications() {
  verificationsApi
    .listPending({ page: 1, limit: 1 })
    .then((res) => set({ pendingVerifications: res.pagination?.total ?? 0 }))
    .catch(() => {});
}

function ensureStarted() {
  if (started) return;
  started = true;
  loadReportedPosts();
  loadPendingVerifications();
}

/** Live counts for sidebar nav badges, keyed by href. */
export function useNavBadges(): Record<string, number> {
  const [local, setLocal] = useState(state);

  useEffect(() => {
    subscribers.add(setLocal);
    // Catches up on any state change between this hook's initial render and
    // this effect running; subsequent updates arrive via the subscriber set.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocal(state);
    ensureStarted();
    return () => {
      subscribers.delete(setLocal);
    };
  }, []);

  // Keep the badge counts in step with the lists themselves.
  useRefreshOn("moderation", loadReportedPosts);
  useRefreshOn("verifications", loadPendingVerifications);

  return {
    "/moderation": local.reportedPosts,
    "/verifications": local.pendingVerifications,
  };
}
