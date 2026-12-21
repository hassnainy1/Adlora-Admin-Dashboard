"use client";

import { useEffect } from "react";

/**
 * Tiny pub/sub used to refetch list data after a mutation elsewhere affects
 * it — e.g. approving a verification document re-runs the sidebar badge
 * count. Deliberately not a data-fetching library: the managers already own
 * their `load()` callbacks, so all this needs to do is call them again.
 */
export type Resource = "users" | "moderation" | "verifications";

type Listener = () => void;

const listeners = new Map<Resource, Set<Listener>>();

export function invalidate(...resources: Resource[]) {
  for (const resource of resources) {
    listeners.get(resource)?.forEach((fn) => fn());
  }
}

/**
 * Re-runs `onInvalidate` whenever `resource` is invalidated.
 * `onInvalidate` must be stable (wrap it in `useCallback`).
 */
export function useRefreshOn(resource: Resource, onInvalidate: Listener) {
  useEffect(() => {
    let set = listeners.get(resource);
    if (!set) {
      set = new Set();
      listeners.set(resource, set);
    }
    set.add(onInvalidate);
    return () => {
      set.delete(onInvalidate);
      if (set.size === 0) listeners.delete(resource);
    };
  }, [resource, onInvalidate]);
}
