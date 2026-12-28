import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/authStore";
import { useBranchStore } from "../stores/branchStore";
import { branchApi } from "../services/api/branches";
import { settlementsApi } from "../services/api/settlements";
import { shopPricingApi } from "../services/api/shopPricing";
import { usePermissions } from "./usePermissions";
import { useMyBranches, useSwitchBranch } from "./useBranchScope";
import { SETUP } from "../lib/shopSetup";

/** What a new shop sets up, in this order */
export const SETUP_STEPS = ["branch", "payment", "services"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/**
 * loading: not known yet. unknown: a request failed, so never guess a step.
 * Otherwise the step the shop is on, or done.
 */
export type SetupStatus = SetupStep | "done" | "loading" | "unknown";

export interface ShopSetup {
  status: SetupStatus;
  /** The step to lead to, or null when there's nothing to say (done, loading, unknown) */
  step: SetupStep | null;
  /** The branch the step is for (none while there's no branch) */
  branchId: string | null;
  /** Only the shop owner can do these steps; the server refuses staff */
  canDo: boolean;
}

/** The first thing missing. A missing answer is never read as "not set up". */
export function setupStatus(facts: {
  /** undefined = not known */
  hasBranch: boolean | undefined;
  hasPayment: boolean | undefined;
  hasServices: boolean | undefined;
  /** Something is still on its way */
  loading: boolean;
}): SetupStatus {
  const waiting = facts.loading ? "loading" : "unknown";
  if (facts.hasBranch === undefined) return waiting;
  if (!facts.hasBranch) return "branch";
  if (facts.hasPayment === undefined) return waiting;
  if (!facts.hasPayment) return "payment";
  if (facts.hasServices === undefined) return waiting;
  return facts.hasServices ? "done" : "services";
}

// The same queries the settings and pricing pages use, so saving there moves setup on
const paymentQuery = (branchId: string) => ({
  queryKey: ["settlement", branchId],
  queryFn: () => settlementsApi.getSettlementDetails(branchId),
  staleTime: 60000,
});
const servicesQuery = (branchId: string) => ({
  queryKey: ["shopPricing", branchId, "ownProducts"],
  queryFn: () => shopPricingApi.ownProducts(branchId),
  staleTime: 60000,
});

/**
 * Looking at all branches: a shop with one finished branch is set up.
 * Otherwise, the branch that's furthest along. Stops at the first finished one.
 */
async function furthestBranch(client: QueryClient, ids: string[]) {
  let best: { branchId: string; status: SetupStep } | null = null;
  for (const branchId of ids) {
    const hasPayment = (await client.fetchQuery(paymentQuery(branchId))).configured;
    const hasServices = (await client.fetchQuery(servicesQuery(branchId))).length > 0;
    if (hasPayment && hasServices) return { branchId, status: "done" as const };
    const status: SetupStep = hasPayment ? "services" : "payment";
    if (!best || (status === "services" && best.status === "payment")) best = { branchId, status };
  }
  return best;
}

/** Which setup step the shop is on, from its real data. The one place that decides. */
export function useShopSetup(): ShopSetup {
  const client = useQueryClient();
  const { user } = useAuthStore();
  const { selectedBranch } = useBranchStore();
  const { isManager } = usePermissions();
  const branches = useMyBranches();

  const mine = branches.data;
  const picked = mine?.find((b) => b.id === selectedBranch?.id)?.id ?? (mine?.length === 1 ? mine[0].id : null);
  const branchId = isManager ? picked : user?.branch_id ?? null;
  const showingAll = isManager && !branchId && (mine?.length ?? 0) > 1;

  const payment = useQuery({ ...paymentQuery(branchId ?? ""), enabled: isManager && !!branchId });
  // Payout details are the owner's; staff get the yes or no from the shop's checklist
  const checklist = useQuery({
    queryKey: ["branchMarketplace", branchId],
    queryFn: () => branchApi.getMarketplaceStatus(branchId!),
    enabled: !!user && !isManager && !!branchId,
    staleTime: 60000,
  });
  const services = useQuery({ ...servicesQuery(branchId ?? ""), enabled: !!user && !!branchId });
  const all = useQuery({
    queryKey: ["shopSetup", mine?.map((b) => b.id)],
    queryFn: () => furthestBranch(client, mine!.map((b) => b.id)),
    enabled: showingAll,
    staleTime: 0,
  });

  let status: SetupStatus;
  if (showingAll) {
    status = all.data?.status ?? (all.isLoading ? "loading" : "unknown");
  } else {
    status = setupStatus({
      hasBranch: isManager ? mine && mine.length > 0 : user ? !!branchId : undefined,
      hasPayment: isManager ? payment.data?.configured : checklist.data?.checklist.find((c) => c.key === "payouts")?.done,
      hasServices: services.data && services.data.length > 0,
      loading: branches.isLoading || payment.isLoading || checklist.isLoading || services.isLoading,
    });
  }

  return {
    status,
    step: status === "done" || status === "loading" || status === "unknown" ? null : status,
    branchId: showingAll ? all.data?.branchId ?? null : branchId,
    canDo: isManager,
  };
}

/** Takes the owner to the step: its branch first, when they're looking at all of them */
export function useGoToStep() {
  const navigate = useNavigate();
  const { branchId } = useShopSetup();
  const { switchTo } = useSwitchBranch();
  return async (step: SetupStep) => {
    if (step !== "branch" && branchId) await switchTo({ id: branchId });
    navigate(SETUP[step].path);
  };
}
