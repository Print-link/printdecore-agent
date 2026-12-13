/**
 * Plan hooks: what the shop's plan allows.
 *
 * Reads GET /subscriptions/access (owner and staff alike), shared under one
 * query key. While it loads, or if billing can't be reached, everything is
 * allowed: the API enforces the plan anyway, so the dashboard never locks a
 * shop out because of a network blip.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { subscriptionApi, type Plan, type PlanAccess } from "../services/api/subscriptions";
import { useAuthStore } from "../stores/authStore";

export const PLAN_ACCESS_KEY = ["planAccess"] as const;

/** Sub-features that ride on a plan flag */
function allows(plan: Plan, feature: string): boolean {
  switch (feature) {
    case "hasWhatsappLabels":
    case "hasWhatsappPolls":
    case "hasWhatsappCatalog":
      return plan.hasWhatsapp;
    case "hasWhatsappBroadcast":
      return plan.hasWhatsapp && plan.maxBroadcastsPerMonth !== 0;
    default: {
      const value = (plan as unknown as Record<string, unknown>)[feature];
      return typeof value === "boolean" ? value : true;
    }
  }
}

export function usePlanAccess() {
  const signedIn = useAuthStore((s) => s.isAuthenticated);
  return useQuery<PlanAccess>({
    queryKey: PLAN_ACCESS_KEY,
    queryFn: subscriptionApi.getAccess,
    enabled: signedIn,
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export function usePlanFeature(feature: string): { allowed: boolean; loading: boolean } {
  const access = usePlanAccess();
  if (access.isLoading) return { allowed: true, loading: true };
  if (!access.data) return { allowed: true, loading: false };
  return { allowed: allows(access.data.plan, feature), loading: false };
}

export function useCurrentPlan(): { plan: Plan | null; loading: boolean; invalidate: () => void } {
  const access = usePlanAccess();
  const queryClient = useQueryClient();
  return {
    plan: access.data?.plan ?? null,
    loading: access.isLoading,
    invalidate: () => {
      queryClient.invalidateQueries({ queryKey: PLAN_ACCESS_KEY });
      queryClient.invalidateQueries({ queryKey: ["billingCurrent"] });
    },
  };
}

export function useTrial(): { trial: { endsAt: string; daysRemaining: number | null } | null; loading: boolean } {
  const access = usePlanAccess();
  const d = access.data;
  return {
    trial: d?.isTrialing && d.trialEndsAt ? { endsAt: d.trialEndsAt, daysRemaining: d.daysRemaining } : null,
    loading: access.isLoading,
  };
}
