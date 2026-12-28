/**
 * Boost — paid placement for a shop.
 *
 * A boost puts the shop at the top of the Shops list in the Printdecore app
 * for customers nearby, labelled "Sponsored". The manager picks a shop and a
 * number of weeks, pays through Paystack, and comes back here, where the
 * payment is confirmed and each boost shows what it brought in.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Card,PageHeader, Select } from "../../components/ui";
import { AlertCircle, Eye, Rocket, ShoppingBag, Star, TrendingUp } from "../../components/icons";
import { useThemeClasses } from "../../lib/theme";
import { cn } from "../../lib/utils";
import { useToast } from "../../contexts/ToastContext";
import { useAuthStore } from "../../stores/authStore";
import { apiService } from "../../services/api";
import { placementApi, type BoostCampaign } from "../../services/api/placements";
import { PageEmpty } from "../../components/shared/SetupEmpty";

const cedis = (pesewas: number) =>
  `GHS ${(pesewas / 100).toLocaleString("en-GH", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";

const STATE_BADGE = {
  running: { label: "Running", color: "green" },
  scheduled: { label: "Starts soon", color: "blue" },
  ended: { label: "Ended", color: "gray" },
} as const;

export default function BoostPage() {
  const theme = useThemeClasses();
  const { success: toastSuccess, error: toastError } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const [params, setParams] = useSearchParams();

  const { data: branches = [] } = useQuery({
    queryKey: ["branches", user?.id],
    queryFn: () => apiService.getAllBranches(user!.id),
    enabled: !!user?.id,
  });

  const [branchId, setBranchId] = useState("");
  const [weeks, setWeeks] = useState(1);
  const activeBranch = branchId || branches[0]?.id || "";

  const { data, isLoading } = useQuery({
    queryKey: ["boost", activeBranch],
    queryFn: () => placementApi.getBoost(activeBranch),
    enabled: !!activeBranch,
  });
  const offer = data?.offer;
  const campaigns = useMemo(() => data?.campaigns ?? [], [data]);

  const checkout = useMutation({
    mutationFn: () => placementApi.startCheckout(activeBranch, weeks),
    onSuccess: ({ authorizationUrl }) => {
      window.location.href = authorizationUrl;
    },
    onError: (e: { response?: { data?: { message?: string } } }) =>
      toastError(e.response?.data?.message || "We couldn't start the payment"),
  });

  // Back from Paystack: confirm the payment once, then tidy the address bar
  const reference = params.get("reference") || params.get("trxref");
  const confirmed = useRef<string | null>(null);
  useEffect(() => {
    if (!reference || confirmed.current === reference) return;
    confirmed.current = reference;
    placementApi
      .confirm(reference)
      .then((c) => {
        if (c.status === "paid") {
          toastSuccess(
            c.state === "scheduled"
              ? `Boost paid. It starts on ${day(c.startsAt)}, when your current boost ends.`
              : "Boost paid. Your shop is now at the top for customers nearby.",
          );
          setBranchId(c.branchId);
        } else {
          toastError("We haven't received this payment yet. If you were charged, it will show here shortly.");
        }
        queryClient.invalidateQueries({ queryKey: ["boost"] });
      })
      .catch(() => toastError("We couldn't check this payment. Refresh the page in a moment."))
      .finally(() => {
        params.delete("reference");
        params.delete("trxref");
        setParams(params, { replace: true });
      });
  }, [reference, params, setParams, queryClient, toastSuccess, toastError]);

  const running = campaigns.find((c) => c.state === "running");
  const totals = useMemo(
    () =>
      campaigns.reduce(
        (t, c) => ({
          views: t.views + (c.results?.views ?? 0),
          taps: t.taps + (c.results?.taps ?? 0),
          orders: t.orders + (c.results?.orders ?? 0),
        }),
        { views: 0, taps: 0, orders: 0 },
      ),
    [campaigns],
  );

  const blocked = !!offer?.blockers.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Boost your shop"
        description="Show up first for customers near you in the Printdecore app"
      />

      {branches.length > 1 && (
        <div className="max-w-xs">
          <Select
            label="Shop"
            value={activeBranch}
            onChange={(e) => setBranchId(e.target.value)}
            options={branches.map((b: { id: string; name: string }) => ({ value: b.id, label: b.name }))}
          />
        </div>
      )}

      {/* Buy */}
      <Card className="p-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-xl space-y-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-amber-50 p-2 dark:bg-amber-900/20">
                <Rocket className="h-5 w-5 text-amber-600" />
              </div>
              <h3 className={cn("text-base font-semibold", theme.text)}>
                {running ? `Boosted until ${day(offer?.boostedUntil ?? running.endsAt)}` : "Get to the top of the list"}
              </h3>
            </div>
            <ul className={cn("list-disc space-y-1 pl-5 text-sm", theme.textSecondary)}>
              <li>
                Your shop shows first in the Shops list for customers within {offer?.radiusKm ?? 10} km, with a
                “Sponsored” label.
              </li>
              <li>
                Up to {offer?.slots ?? 2} shops are boosted in an area at a time. If more have paid, they take turns.
              </li>
              <li>Boosts show while your shop is open, and need a rating of {offer?.minRating ?? 3.5} stars or more.</li>
              <li>A new boost starts straight away, or when your current one ends.</li>
            </ul>
          </div>

          <div className="w-full space-y-3 lg:w-72">
            <Select
              label="How long"
              value={String(weeks)}
              onChange={(e) => setWeeks(Number(e.target.value))}
              options={Array.from({ length: offer?.maxWeeks ?? 4 }, (_, i) => ({
                value: String(i + 1),
                label: `${i + 1} week${i ? "s" : ""}`,
              }))}
            />
            <div className="flex items-baseline justify-between">
              <span className={cn("text-sm", theme.textSecondary)}>Total</span>
              <span className={cn("text-2xl font-bold", theme.text)}>
                {offer ? cedis(offer.weekPricePesewas * weeks) : "…"}
              </span>
            </div>
            <Button
              className="w-full"
              loading={checkout.isPending}
              disabled={!offer || blocked || !activeBranch}
              onClick={() => checkout.mutate()}
            >
              {running ? "Add more weeks" : "Pay and boost"}
            </Button>
            {offer && <p className={cn("text-xs", theme.textSecondary)}>{cedis(offer.weekPricePesewas)} a week, paid once. It doesn't renew.</p>}
          </div>
        </div>

        {blocked && (
          <div className="mt-4 flex gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              {offer!.blockers.map((b) => (
                <p key={b}>{b}</p>
              ))}
            </div>
          </div>
        )}
      </Card>

      {/* Totals */}
      {campaigns.length > 0 && (
        <div className="grid grid-cols-3 gap-4">
          <Stat icon={Eye} tint="blue" value={totals.views} label="Times shown" />
          <Stat icon={Star} tint="purple" value={totals.taps} label="Shop opened" />
          <Stat icon={ShoppingBag} tint="green" value={totals.orders} label="Paid orders while boosted" />
        </div>
      )}

      {/* History */}
      <Card>
        <div className="border-b border-gray-200 p-4 dark:border-gray-700">
          <h3 className={cn("text-sm font-semibold", theme.text)}>Your boosts</h3>
        </div>
        {isLoading ? (
          <div className="p-8 text-center">
            <p className={theme.textSecondary}>Loading...</p>
          </div>
        ) : campaigns.length === 0 ? (
          <PageEmpty art="boost" title="No boosts yet" description="Boost your shop to see how many customers it reaches." />
        ) : (
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {campaigns.map((c) => (
              <BoostRow key={c.id} campaign={c} />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function Stat({
  icon: Icon,
  tint,
  value,
  label,
}: {
  icon: typeof Eye;
  tint: "blue" | "purple" | "green";
  value: number;
  label: string;
}) {
  const theme = useThemeClasses();
  const bg = { blue: "bg-blue-50 dark:bg-blue-900/20", purple: "bg-purple-50 dark:bg-purple-900/20", green: "bg-green-50 dark:bg-green-900/20" }[tint];
  const fg = { blue: "text-blue-600", purple: "text-purple-600", green: "text-green-600" }[tint];
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <div className={cn("rounded-lg p-2", bg)}>
          <Icon className={cn("h-5 w-5", fg)} />
        </div>
        <div>
          <p className={cn("text-2xl font-bold", theme.text)}>{value.toLocaleString()}</p>
          <p className={cn("text-xs", theme.textSecondary)}>{label}</p>
        </div>
      </div>
    </Card>
  );
}

function BoostRow({ campaign: c }: { campaign: BoostCampaign }) {
  const theme = useThemeClasses();
  const badge = c.status === "cancelled" ? { label: "Stopped", color: "red" as const } : c.state ? STATE_BADGE[c.state] : null;
  const r = c.results;
  const change = r ? r.orders - r.ordersBefore : 0;

  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex items-center gap-2">
          <p className={cn("text-sm font-semibold", theme.text)}>
            {c.weeks} week{c.weeks > 1 ? "s" : ""} · {cedis(c.amountPesewas)}
          </p>
          {badge && <Badge color={badge.color}>{badge.label}</Badge>}
        </div>
        <p className={cn("text-xs", theme.textSecondary)}>
          {day(c.startsAt)} – {day(c.endsAt)}
        </p>
      </div>
      {r && c.state !== "scheduled" && (
        <div className={cn("flex gap-5 text-sm", theme.textSecondary)}>
          <span>
            <b className={theme.text}>{r.views.toLocaleString()}</b> shown
          </span>
          <span>
            <b className={theme.text}>{r.taps.toLocaleString()}</b> opened
          </span>
          <span className="inline-flex items-center gap-1">
            <b className={theme.text}>{r.orders}</b> orders
            {r.ordersBefore > 0 || r.orders > 0 ? (
              <span className={cn("inline-flex items-center gap-0.5 text-xs", change > 0 ? "text-green-600" : "")}>
                {change > 0 && <TrendingUp className="h-3.5 w-3.5" />}({r.ordersBefore} before)
              </span>
            ) : null}
          </span>
        </div>
      )}
    </div>
  );
}
