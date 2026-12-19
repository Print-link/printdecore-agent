/**
 * Billing notices shown across the dashboard.
 *
 * PlanRefusedToasts  when the API refuses something because of the plan, one
 *                    toast says why (owners are pointed to Billing, staff to
 *                    the owner).
 * BillingBanner      a strip above every page for the shop owner when billing
 *                    needs attention: a trial ending within a week, a missed
 *                    payment, a plan paid by MoMo or bank that's due within a
 *                    week, or a plan that won't renew. Shops that pay each
 *                    period get "Pay now" (straight to Paystack); card plans
 *                    get "Update card".
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../contexts/ToastContext";
import { useAuthStore } from "../../stores/authStore";
import { subscriptionApi } from "../../services/api/subscriptions";
import { PLAN_ACCESS_KEY, usePlanAccess } from "../../hooks/usePlanFeature";
import { cn } from "../../lib/utils";
import { useThemeClasses } from "../../lib/theme";

const BILLING_PATH = "/app/settings/billing";

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export function PlanRefusedToasts() {
  const { error } = useToast();
  const isManager = useAuthStore((s) => s.user?.role === "manager");
  const last = useRef(0);

  useEffect(() => {
    const onRefused = (e: Event) => {
      // One toast for a burst of refused requests
      if (Date.now() - last.current < 4000) return;
      last.current = Date.now();
      const message = (e as CustomEvent<{ message?: string }>).detail?.message;
      error(
        isManager
          ? message || "Your plan doesn't include this. Upgrade in Settings, then Billing."
          : "Your shop's plan doesn't include this. Ask the shop owner to upgrade.",
        "Not on your plan",
      );
    };
    window.addEventListener("plan-refused", onRefused);
    return () => window.removeEventListener("plan-refused", onRefused);
  }, [error, isManager]);

  return null;
}

export function BillingBanner() {
  const isManager = useAuthStore((s) => s.user?.role === "manager");
  const access = usePlanAccess();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error } = useToast();
  const [hidden, setHidden] = useState<string | null>(null);
  const t = useThemeClasses();

  const updateCard = useMutation({
    mutationFn: subscriptionApi.updatePaymentMethod,
    onSuccess: (res) => window.open(res.url, "_blank", "noopener"),
    onError: () => navigate(BILLING_PATH),
  });
  const payNow = useMutation({
    mutationFn: subscriptionApi.payOnce,
    onSuccess: (res) => {
      window.location.href = res.authorizationUrl;
    },
    onError: () => navigate(BILLING_PATH),
  });
  const resume = useMutation({
    mutationFn: subscriptionApi.resume,
    onSuccess: (res) => {
      success(res.message);
      queryClient.invalidateQueries({ queryKey: PLAN_ACCESS_KEY });
      queryClient.invalidateQueries({ queryKey: ["billingCurrent"] });
    },
    onError: () => error("We couldn't turn renewal back on. Try again from Billing."),
  });

  const a = access.data;
  if (!isManager || !a) return null;

  let notice: { id: string; tone: "warn" | "info"; text: string; action: string; onAction: () => void; busy?: boolean } | null =
    null;
  const byCard = a.paysByCard ?? true;
  const payAgain = () => payNow.mutate({ planSlug: a.plan.slug, billingCycle: a.billingCycle ?? "monthly" });
  const daysToEnd = a.currentPeriodEnd ? Math.ceil((new Date(a.currentPeriodEnd).getTime() - Date.now()) / 86_400_000) : null;
  if (a.status === "past_due" && !byCard) {
    notice = {
      id: "past_due",
      tone: "warn",
      text: a.graceEndsAt
        ? `Your ${a.plan.name} payment is due. Pay by ${day(a.graceEndsAt)} to keep your plan.`
        : `Your ${a.plan.name} payment is due. Pay now to keep your plan.`,
      action: "Pay now",
      onAction: payAgain,
      busy: payNow.isPending,
    };
  } else if (a.status === "past_due") {
    notice = {
      id: "past_due",
      tone: "warn",
      text: a.graceEndsAt
        ? `We couldn't take your ${a.plan.name} payment. Update your card by ${day(a.graceEndsAt)} to keep your plan.`
        : `We couldn't take your ${a.plan.name} payment. Update your card to keep your plan.`,
      action: "Update card",
      onAction: () => updateCard.mutate(),
      busy: updateCard.isPending,
    };
  } else if (a.isTrialing && a.daysRemaining != null && a.daysRemaining <= 7) {
    notice = {
      id: `trial_${a.daysRemaining}`,
      tone: a.daysRemaining <= 1 ? "warn" : "info",
      text:
        a.daysRemaining <= 1
          ? `Your ${a.plan.name} trial ends tomorrow. Pay with mobile money, bank or card to keep it.`
          : `Your ${a.plan.name} trial ends in ${a.daysRemaining} days. Pay now to keep it; you keep your free days.`,
      action: "Keep my plan",
      onAction: () => navigate(BILLING_PATH),
    };
  } else if (a.status === "active" && !byCard && !a.cancelAtPeriodEnd && a.currentPeriodEnd && daysToEnd != null && daysToEnd <= 7) {
    notice = {
      id: `due_${daysToEnd}`,
      tone: daysToEnd <= 1 ? "warn" : "info",
      text:
        daysToEnd <= 1
          ? `Your ${a.plan.name} plan is paid until ${day(a.currentPeriodEnd)}. Pay now to keep it without a break.`
          : `Your ${a.plan.name} plan is due on ${day(a.currentPeriodEnd)}. Paying early keeps the days you have left.`,
      action: "Pay now",
      onAction: payAgain,
      busy: payNow.isPending,
    };
  } else if (a.cancelAtPeriodEnd && a.currentPeriodEnd) {
    notice = {
      id: "cancelling",
      tone: "info",
      text: `Your ${a.plan.name} plan won't renew. It ends on ${day(a.currentPeriodEnd)}, then you're on Starter.`,
      action: "Keep my plan",
      onAction: () => resume.mutate(),
      busy: resume.isPending,
    };
  }
  if (!notice || hidden === notice.id) return null;

  const warn = notice.tone === "warn";
  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2.5 text-sm sm:px-6",
        warn
          ? t.isDark ? "border-red-900/50 bg-red-950/40 text-red-200" : "border-red-200 bg-red-50 text-red-900"
          : t.isDark ? "border-amber-900/40 bg-amber-950/30 text-amber-100" : "border-amber-200 bg-amber-50 text-amber-950",
      )}
    >
      <span className="min-w-0 flex-1">{notice.text}</span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={notice.onAction}
          disabled={notice.busy}
          className={cn(
            "h-8 rounded-md px-3 text-sm font-semibold disabled:opacity-60",
            warn ? "bg-red-600 text-white hover:bg-red-700" : "bg-amber-400 text-gray-900 hover:bg-amber-500",
          )}
        >
          {notice.busy ? "Opening…" : notice.action}
        </button>
        {!warn && (
          <button
            type="button"
            onClick={() => setHidden(notice!.id)}
            aria-label="Hide this notice"
            className="rounded p-1 opacity-60 hover:opacity-100"
          >
            <svg viewBox="0 0 16 16" aria-hidden className="h-4 w-4">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
