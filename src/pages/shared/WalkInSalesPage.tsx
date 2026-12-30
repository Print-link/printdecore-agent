import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore";
import { useBranchStore } from "../../stores/branchStore";
import { usePermissions } from "../../hooks/usePermissions";
import { useToast } from "../../contexts/ToastContext";
import { walkInSalesApi, type PaymentMethod, type WalkInPeriod, type WalkInSale } from "../../services/api/walkInSales";
import { RecordSaleModal } from "../../components/shared/walk-in/RecordSaleModal";
import { Badge, Button, EmptyState, Input, Modal, Skeleton } from "../../components/ui";
import { Plus, Receipt } from "../../components/icons";
import { useThemeClasses } from "../../lib/theme";
import { cn, formatCurrency } from "../../lib/utils";

const PERIODS: { value: WalkInPeriod; label: string; empty: string }[] = [
  { value: "today", label: "Today", empty: "No walk-in sales today" },
  { value: "7d", label: "7 days", empty: "No walk-in sales in the last 7 days" },
  { value: "30d", label: "30 days", empty: "No walk-in sales in the last 30 days" },
];

const METHOD_LABEL: Record<PaymentMethod, string> = { cash: "Cash", momo: "MoMo", bank: "Card or bank" };

const when = (iso: string, period: WalkInPeriod) => {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-GH", { hour: "numeric", minute: "2-digit" });
  return period === "today" ? time : `${d.toLocaleDateString("en-GH", { day: "numeric", month: "short" })}, ${time}`;
};

/** Sales made at the counter: the takings, and each sale behind them. ?new=1 opens the form. */
export default function WalkInSalesPage() {
  const t = useThemeClasses();
  const { user } = useAuthStore();
  const { isManager } = usePermissions();
  const { selectedBranch } = useBranchStore();
  const [params, setParams] = useSearchParams();
  const [period, setPeriod] = useState<WalkInPeriod>("today");
  const [cancelling, setCancelling] = useState<WalkInSale | null>(null);

  const recording = params.has("new");
  const setRecording = (on: boolean) => setParams(on ? { new: "1" } : {}, { replace: true });

  const branchId = isManager ? (selectedBranch?.id ?? null) : (user?.branch_id ?? null);
  const { data, isError, refetch } = useQuery({
    queryKey: ["walkInSales", branchId, period],
    queryFn: () => walkInSalesApi.list(branchId, period),
    refetchInterval: 60000,
  });

  const allBranches = isManager && !selectedBranch;
  const current = PERIODS.find((p) => p.value === period)!;
  const recordButton = (
    <Button icon={Plus} size="lg" className="w-full sm:w-auto" onClick={() => setRecording(true)}>
      Record a sale
    </Button>
  );

  return (
    <>
      <div className="max-w-4xl mx-auto space-y-5">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className={cn("text-xl sm:text-2xl font-semibold tracking-tight", t.text)}>Walk-in sales</h1>
            <p className={cn("text-sm mt-0.5", t.textSecondary)}>Sales at your counter. No commission.</p>
          </div>
          {recordButton}
        </header>

        <section className={cn("rounded-xl overflow-hidden", t.surface)}>
          <div className={cn("flex flex-wrap items-start justify-between gap-4 p-5 border-b", t.border)}>
            <div>
              <p className={cn("text-sm", t.textSecondary)}>{data && !data.everyone ? "Recorded by you" : "Total"}</p>
              {data ? (
                <>
                  <p className={cn("text-3xl font-semibold tabular-nums tracking-tight mt-0.5", t.text)}>{formatCurrency(data.total)}</p>
                  <p className={cn("text-sm mt-1", t.textSecondary)}>
                    {data.count} {data.count === 1 ? "sale" : "sales"}
                  </p>
                </>
              ) : (
                <Skeleton className="h-9 w-40 mt-1.5" />
              )}
            </div>
            <div role="radiogroup" aria-label="Period" className={cn("inline-flex p-0.5 rounded-lg border", t.border, t.surfaceInset)}>
              {PERIODS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  role="radio"
                  aria-checked={period === p.value}
                  onClick={() => setPeriod(p.value)}
                  className={cn(
                    "px-3 py-1.5 text-sm rounded-md transition-colors",
                    period === p.value
                      ? cn("font-medium shadow-sm", t.isDark ? "bg-gray-700 text-white" : "bg-white text-gray-900")
                      : t.textSecondary,
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {!!data?.count && (
            <dl className={cn("grid sm:grid-cols-3 py-1.5 sm:py-0 border-b sm:divide-x", t.border, t.isDark ? "divide-gray-700" : "divide-gray-200")}>
              {(Object.keys(METHOD_LABEL) as PaymentMethod[]).map((m) => (
                <div key={m} className="flex sm:block items-baseline justify-between px-5 py-1.5 sm:py-3">
                  <dt className={cn("text-sm sm:text-xs", t.textSecondary)}>{METHOD_LABEL[m]}</dt>
                  <dd className={cn("text-sm sm:text-base font-semibold tabular-nums sm:mt-0.5", t.text)}>{formatCurrency(data.byMethod[m])}</dd>
                </div>
              ))}
            </dl>
          )}

          {!data ? (
            isError ? (
              <EmptyState title="Couldn't load your sales" description="Check your connection and try again." action={<Button onClick={() => refetch()}>Try again</Button>} />
            ) : (
              <div className="p-5 space-y-4">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            )
          ) : !data.sales.length ? (
            <EmptyState icon={Receipt} title={current.empty} />
          ) : (
            <ul className={cn("divide-y", t.isDark ? "divide-gray-700" : "divide-gray-100")}>
              {data.sales.map((s) => (
                <SaleRow key={s.id} sale={s} period={period} showBranch={allBranches} showRecorder={data.everyone} onCancel={() => setCancelling(s)} />
              ))}
            </ul>
          )}
        </section>
      </div>
      {recording && <RecordSaleModal onClose={() => setRecording(false)} />}
      {cancelling && <CancelSaleModal sale={cancelling} onClose={() => setCancelling(null)} />}
    </>
  );
}

function SaleRow({
  sale: s,
  period,
  showBranch,
  showRecorder,
  onCancel,
}: {
  sale: WalkInSale;
  period: WalkInPeriod;
  showBranch: boolean;
  showRecorder: boolean;
  onCancel: () => void;
}) {
  const t = useThemeClasses();
  const details = [when(s.createdAt, period), METHOD_LABEL[s.paymentMethod], showBranch && s.branchName, showRecorder && s.recordedBy].filter(Boolean).join(" · ");
  const extra = [s.customerName, s.customerPhone, s.note].filter(Boolean).join(" · ");
  return (
    <li className="flex items-start gap-3 px-5 py-3.5">
      <div className="flex-1 min-w-0">
        <p className={cn("text-sm font-medium break-words", s.cancelled ? cn("line-through", t.textTertiary) : t.text)}>
          {s.item}
          {s.quantity > 1 && <span className={cn("font-normal", t.textSecondary)}> × {s.quantity.toLocaleString("en-GH")}</span>}
        </p>
        <p className={cn("text-xs mt-0.5", t.textSecondary)}>{details}</p>
        {extra && <p className={cn("text-xs mt-0.5 break-words", t.textSecondary)}>{extra}</p>}
        {s.cancelled && s.cancelReason && <p className={cn("text-xs mt-0.5 break-words", t.textSecondary)}>Reason: {s.cancelReason}</p>}
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <p className={cn("text-sm font-semibold tabular-nums", s.cancelled ? cn("line-through", t.textTertiary) : t.text)}>{formatCurrency(s.amount)}</p>
        {s.cancelled ? (
          <Badge color="red">Cancelled</Badge>
        ) : (
          s.canCancel && (
            <button type="button" onClick={onCancel} aria-label={`Cancel ${s.item}, ${formatCurrency(s.amount)}`} className={cn("text-xs px-3 py-2 -mr-3 -my-1 hover:underline", t.textSecondary)}>
              Cancel
            </button>
          )
        )}
      </div>
    </li>
  );
}

function CancelSaleModal({ sale, onClose }: { sale: WalkInSale; onClose: () => void }) {
  const t = useThemeClasses();
  const queryClient = useQueryClient();
  const toast = useToast();
  const [reason, setReason] = useState("");
  const cancel = useMutation({
    mutationFn: () => walkInSalesApi.cancel(sale.id, reason.trim()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["walkInSales"] });
      queryClient.invalidateQueries({ queryKey: ["vendorHome"] });
      queryClient.invalidateQueries({ queryKey: ["reportResult"] });
      toast.success("It no longer counts in your sales.", "Sale cancelled");
      onClose();
    },
  });
  const failed = cancel.error as { response?: { data?: { message?: string } } } | null;
  return (
    <Modal open onClose={() => !cancel.isPending && onClose()} title="Cancel this sale?">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (reason.trim() && !cancel.isPending) cancel.mutate();
        }}
      >
        <p className={cn("text-sm", t.textSecondary)}>
          {sale.item}, {formatCurrency(sale.amount)}. It stays in the list, marked cancelled.
        </p>
        <Input label="Reason" aria-label="Reason" autoFocus maxLength={200} placeholder="Wrong amount" value={reason} onChange={(e) => setReason(e.target.value)} className="text-base sm:text-sm" />
        {cancel.isError && (
          <p role="alert" className="text-sm text-red-500">
            {failed?.response?.data?.message ?? "Couldn't cancel it. Check your connection and try again."}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose} disabled={cancel.isPending}>
            Keep sale
          </Button>
          <Button type="submit" variant="danger" disabled={!reason.trim()} loading={cancel.isPending}>
            Cancel sale
          </Button>
        </div>
      </form>
    </Modal>
  );
}
