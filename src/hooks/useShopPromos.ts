import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { useAuthStore } from "../stores/authStore";
import { discountApi, type ShopPromo } from "../services/api/discounts";
import { SEEN_PROMOS_PREFIX } from "../lib/seenPromos";
import { useMyBranches } from "./useBranchScope";
import { usePermissions } from "./usePermissions";

export type BranchPromo = ShopPromo & { branchId: string; branchName: string };

const read = (key: string): string[] => {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
};

/** Seen during this visit, so every place showing the alert clears at once */
const useSeen = create<{ seen: Record<string, string[]>; add: (key: string, ids: string[]) => void }>()((set) => ({
  seen: {},
  add: (key, ids) =>
    set((s) => {
      const all = [...new Set([...read(key), ...(s.seen[key] ?? []), ...ids])];
      try {
        localStorage.setItem(key, JSON.stringify(all));
      } catch {
        // storage unavailable; it stays seen for this visit
      }
      return { seen: { ...s.seen, [key]: all } };
    }),
}));

/**
 * The discounts Printdecore has set up for the manager's branches, and which
 * of them this person hasn't looked at yet on this device.
 */
export function useShopPromos() {
  const userId = useAuthStore((s) => s.user?.id);
  const { isManager } = usePermissions();
  const { data: branches = [] } = useMyBranches();
  const { data: promos } = useQuery({
    queryKey: ["shop-promos", branches.map((b) => b.id)],
    queryFn: async (): Promise<BranchPromo[]> =>
      (
        await Promise.all(
          branches.map(async (b) => (await discountApi.getShopPromos(b.id)).map((p) => ({ ...p, branchId: b.id, branchName: b.name }))),
        )
      ).flat(),
    enabled: isManager && branches.length > 0,
    staleTime: 60_000,
    refetchInterval: 5 * 60_000,
    refetchOnWindowFocus: true,
  });

  const key = `${SEEN_PROMOS_PREFIX}${userId}`;
  const { seen, add } = useSeen();
  const seenNow = seen[key];
  const unseen = useMemo(() => {
    const ids = seenNow ?? read(key);
    return (promos ?? []).filter((p) => !ids.includes(p.id));
  }, [promos, seenNow, key]);
  const markSeen = useCallback(() => {
    if (userId && unseen.length) add(key, unseen.map((p) => p.id));
  }, [userId, unseen, add, key]);

  return { promos: promos ?? [], unseen, markSeen };
}
