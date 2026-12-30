import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../../../stores/authStore";
import { useBranchStore } from "../../../stores/branchStore";
import { usePermissions } from "../../../hooks/usePermissions";
import { useMyBranches } from "../../../hooks/useBranchScope";
import { useToast } from "../../../contexts/ToastContext";
import { walkInSalesApi, type NewWalkInSale, type PaymentMethod } from "../../../services/api/walkInSales";
import { Button, Input, Modal, Select } from "../../ui";
import { Banknote, ChevronDown, CreditCard, Phone } from "../../icons";
import { useThemeClasses } from "../../../lib/theme";
import { cn, formatCurrency } from "../../../lib/utils";

const METHODS: { value: PaymentMethod; label: string; icon: typeof Banknote }[] = [
  { value: "cash", label: "Cash", icon: Banknote },
  { value: "momo", label: "MoMo", icon: Phone },
  { value: "bank", label: "Card or bank", icon: CreditCard },
];

const SUGGESTIONS = 6;

/** Records a sale made at the counter: what, how much, how it was paid. */
export function RecordSaleModal({ onClose }: { onClose: () => void }) {
  const t = useThemeClasses();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuthStore();
  const { isManager } = usePermissions();
  const { selectedBranch } = useBranchStore();
  const { data: branches = [] } = useMyBranches();

  // One id for the life of the form, so a retry can't record the sale twice
  const [id] = useState(() => crypto.randomUUID());
  const [pickedBranch, setPickedBranch] = useState("");
  const [item, setItem] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [showMore, setShowMore] = useState(false);
  const [quantity, setQuantity] = useState("1");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [note, setNote] = useState("");

  const chooseBranch = isManager && !selectedBranch;
  const branchId = isManager ? (selectedBranch?.id ?? pickedBranch) : (user?.branch_id ?? "");

  const { data: services = [] } = useQuery({
    queryKey: ["walkInServices", branchId],
    queryFn: () => walkInSalesApi.services(branchId),
    enabled: !!branchId,
    staleTime: 60000,
  });

  const typed = item.trim().toLowerCase();
  const service = services.find((s) => s.name.toLowerCase() === typed);
  const suggestions = useMemo(
    () => (service ? [] : services.filter((s) => s.name.toLowerCase().includes(typed)).slice(0, SUGGESTIONS)),
    [services, service, typed],
  );

  const value = Number(amount);
  const count = Number(quantity);
  const ready = !!branchId && !!typed && value >= 0.01 && Number.isInteger(count) && count > 0;

  const record = useMutation({
    mutationFn: (sale: NewWalkInSale) => walkInSalesApi.record(sale),
    onSuccess: (saved, sent) => {
      queryClient.invalidateQueries({ queryKey: ["walkInSales"] });
      queryClient.invalidateQueries({ queryKey: ["walkInServices"] });
      queryClient.invalidateQueries({ queryKey: ["vendorHome"] });
      queryClient.invalidateQueries({ queryKey: ["reportResult"] });
      if (Math.abs(saved.amount - sent.amount) > 0.001 || saved.paymentMethod !== sent.paymentMethod) {
        // An earlier try got through after all, before the form was changed
        toast.warning(`It was already recorded as ${formatCurrency(saved.amount)}. Cancel it if that's wrong.`, "Check this sale", 10000);
      } else {
        toast.success(`${formatCurrency(saved.amount)} for ${saved.item}.`, "Sale recorded");
      }
      onClose();
    },
  });
  const failed = record.error as { response?: { data?: { message?: string } } } | null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || record.isPending) return;
    record.mutate({
      id,
      branchId,
      ...(service ? { serviceId: service.id } : { itemName: item.trim() }),
      quantity: count,
      amount: value,
      paymentMethod: method,
      customerName: customerName.trim() || undefined,
      customerPhone: customerPhone.trim() || undefined,
      note: note.trim() || undefined,
    });
  };

  const label = cn("block text-sm font-medium mb-1.5", t.textSecondary);

  return (
    <Modal open onClose={() => !record.isPending && onClose()} title="Record a walk-in sale">
      <form onSubmit={submit} className="-m-6">
        <div className="max-h-[calc(100dvh-13rem)] overflow-y-auto p-5 sm:p-6 space-y-5">
          {chooseBranch && (
            <Select
              label="Branch"
              aria-label="Branch"
              placeholder="Choose a branch"
              options={branches.map((b) => ({ value: b.id, label: b.name }))}
              value={pickedBranch}
              onChange={(e) => {
                setPickedBranch(e.target.value);
                setItem("");
              }}
            />
          )}

          <div>
            <label htmlFor="walk-in-item" className={label}>
              What did you sell?
            </label>
            <Input
              id="walk-in-item"
              value={item}
              maxLength={120}
              autoComplete="off"
              autoFocus={!chooseBranch}
              placeholder="Search or type anything"
              className="text-base sm:text-sm"
              onChange={(e) => setItem(e.target.value)}
            />
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2.5">
                {suggestions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setItem(s.name)}
                    className={cn(
                      "max-w-full truncate px-3 py-1.5 rounded-full border text-sm transition-colors",
                      t.isDark ? "border-gray-600 text-gray-200 hover:bg-gray-700" : "border-gray-200 text-gray-700 hover:bg-gray-50",
                    )}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="walk-in-amount" className={label}>
              Total paid
            </label>
            <div className="relative">
              <span className={cn("absolute left-4 top-1/2 -translate-y-1/2 text-lg font-medium", t.textTertiary)}>GH₵</span>
              <Input
                id="walk-in-amount"
                value={amount}
                inputMode="decimal"
                autoComplete="off"
                placeholder="0.00"
                className="pl-16 py-3 text-2xl font-semibold tabular-nums"
                onChange={(e) => {
                  const next = e.target.value.replace(/,/g, "");
                  if (/^\d{0,7}(\.\d{0,2})?$/.test(next)) setAmount(next);
                }}
              />
            </div>
          </div>

          <div>
            <p id="walk-in-method" className={label}>
              Paid with
            </p>
            <div role="radiogroup" aria-labelledby="walk-in-method" className="grid grid-cols-3 gap-2">
              {METHODS.map(({ value: v, label: name, icon: Icon }) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={method === v}
                  onClick={() => setMethod(v)}
                  className={cn(
                    "flex flex-col items-center gap-1 px-2 py-2.5 rounded-lg border text-sm font-medium transition-colors",
                    method === v
                      ? "bg-amber-400 border-amber-400 text-gray-900"
                      : t.isDark
                        ? "border-gray-600 text-gray-300 hover:bg-gray-700"
                        : "border-gray-200 text-gray-600 hover:bg-gray-50",
                  )}
                >
                  <Icon size={20} />
                  {name}
                </button>
              ))}
            </div>
          </div>

          {showMore ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input label="Quantity" aria-label="Quantity" type="number" inputMode="numeric" min={1} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                <Input label="Customer phone" aria-label="Customer phone" type="tel" maxLength={20} value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
              </div>
              <Input label="Customer name" aria-label="Customer name" maxLength={120} value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
              <Input label="Note" aria-label="Note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          ) : (
            <button type="button" onClick={() => setShowMore(true)} className={cn("inline-flex items-center gap-1 text-sm font-medium", t.textSecondary)}>
              Add quantity or customer <ChevronDown size={14} />
            </button>
          )}

          {record.isError && (
            <p role="alert" className="text-sm text-red-500">
              {failed?.response?.data?.message ?? "Couldn't reach Printdecore. Check your connection and try again. It won't be recorded twice."}
            </p>
          )}
        </div>
        <div className={cn("px-5 sm:px-6 py-4 border-t", t.border)}>
          <Button type="submit" size="lg" className="w-full" disabled={!ready} loading={record.isPending}>
            {value >= 0.01 ? `Record ${formatCurrency(value)}` : "Record sale"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
