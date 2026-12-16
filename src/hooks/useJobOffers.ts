import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/authStore";
import { useBranchStore } from "../stores/branchStore";
import { useToast } from "../contexts/ToastContext";
import { PERMISSIONS, usePermissions } from "./usePermissions";
import { useMyBranches, useSwitchBranch } from "./useBranchScope";
import { acceptJobOffer, declineJobOffer, getJobOffers, JobOfferError, type JobOffer } from "../services/api/jobOffers";

/**
 * Jobs offered to the branch being worked on, or to every branch when a
 * manager has none chosen. Checked every few seconds, in background tabs too:
 * a shop has minutes to accept, and may be in another window.
 */
export function useJobOffers() {
  const { user } = useAuthStore();
  const { selectedBranch } = useBranchStore();
  const { isManager, isClerk, hasPermission } = usePermissions();
  const { data: branches } = useMyBranches();

  const branchIds = useMemo(() => {
    if (isClerk) return user?.branch_id ? [user.branch_id] : [];
    if (selectedBranch) return [selectedBranch.id];
    return (branches ?? []).map((b) => b.id);
  }, [isClerk, user?.branch_id, selectedBranch, branches]);

  const { data = [] } = useQuery({
    queryKey: ["jobOffers", ...branchIds],
    queryFn: async () => {
      const lists = await Promise.all(branchIds.map(getJobOffers));
      // Offered to two of your branches: show it once
      const seen = new Set<string>();
      return lists.flat().filter((o) => !seen.has(o.orderId) && !!seen.add(o.orderId));
    },
    enabled: branchIds.length > 0 && (isManager || hasPermission(PERMISSIONS.ORDERS_VIEW)),
    refetchInterval: 5000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
  });

  const open = useMemo(() => data.filter((o) => o.status === "open"), [data]);
  const taken = useMemo(() => data.filter((o) => o.status === "taken"), [data]);
  return { open, taken, canAnswer: isManager || hasPermission(PERMISSIONS.ORDERS_UPDATE) };
}

/** Accept or decline a job, and go straight to it once it's yours */
export function useAnswerJobOffer() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { success, info, error: showError } = useToast();
  const { switchTo } = useSwitchBranch();

  const refresh = useCallback(
    () =>
      Promise.all(
        ["jobOffers", "branchOrders", "vendorHome"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      ),
    [queryClient],
  );

  const onError = async (error: unknown) => {
    const message = error instanceof Error ? error.message : "We couldn't complete that request. Please try again.";
    if (error instanceof JobOfferError && error.gone) info(message, "Order no longer available", 6000);
    else showError(message, "Response not sent", 5000);
    await refresh();
  };

  const accept = useMutation({
    mutationFn: (offer: JobOffer) => acceptJobOffer(offer),
    onSuccess: async (result, offer) => {
      success(result.message, "Order accepted", 6000);
      await switchTo({ id: offer.branchId });
      await refresh();
      navigate(`/app/orders?order=${offer.orderId}`);
    },
    onError,
  });

  const decline = useMutation({
    mutationFn: ({ offer, reason }: { offer: JobOffer; reason: string }) => declineJobOffer(offer, reason),
    onSuccess: async (message) => {
      success(message, "Order declined", 4000);
      await refresh();
    },
    onError,
  });

  return { accept, decline };
}
