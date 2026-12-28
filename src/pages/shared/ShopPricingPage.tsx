import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../../stores/authStore";
import { useBranchStore } from "../../stores/branchStore";
import { useThemeClasses } from "../../lib/theme";
import { cn } from "../../lib/utils";
import { usePermissions } from "../../hooks/usePermissions";
import { Badge, Button, Card, EmptyState, PageHeader } from "../../components/ui";
import { SetupEmpty } from "../../components/shared/SetupEmpty";
import { useShopSetup } from "../../hooks/useShopSetup";
import { Plus, Search, Sparkles, Upload } from "../../components/icons";
import { pricingError, shopPricingApi, UNIT_LABEL, type OwnProductRow } from "../../services/api/shopPricing";
import { OwnProductEditor } from "./pricing/OwnProductEditor";
import { PricingAssistant } from "./pricing/PricingAssistant";
import { listDrafts, removeDraft } from "../../lib/serviceDrafts";
import { NewServicePicker, type PickedListing } from "./pricing/NewServicePicker";

/**
 * The shop's services and their prices. Each service is the shop's own: add
 * one by hand, or let the AI read an Excel price list. Saving puts it live.
 */
export default function ShopPricingPage() {
  const { user } = useAuthStore();
  const { selectedBranch } = useBranchStore();
  const { isClerk } = usePermissions();
  const t = useThemeClasses();
  const branchId: string | undefined = isClerk ? user?.branch_id : selectedBranch?.id;
  const canEdit = !isClerk;
  const { step } = useShopSetup();
  const [params, setParams] = useSearchParams();

  const { data: services = [], isLoading, error } = useQuery({
    queryKey: ["shopPricing", branchId, "ownProducts"],
    queryFn: () => shopPricingApi.ownProducts(branchId!),
    enabled: !!branchId,
  });
  /** undefined = closed, null = a new service */
  const [editing, setEditing] = useState<OwnProductRow | null | undefined>(undefined);
  const [assistantOpen, setAssistantOpen] = useState(false);
  /** New service: its category is picked first, then the editor opens with it */
  const [picking, setPicking] = useState(false);
  const [listing, setListing] = useState<PickedListing | undefined>(undefined);
  /** An unfinished new service being carried on */
  const [draftId, setDraftId] = useState<string | undefined>(undefined);
  const [discarded, setDiscarded] = useState(0);
  const drafts = useMemo(
    () => (branchId && canEdit && editing === undefined ? listDrafts(branchId) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [branchId, canEdit, editing, discarded],
  );
  const unfinished = drafts.filter((d) => d.isNew && !services.some((s) => s.id === d.id));
  const picked = useCallback((l: PickedListing) => {
    setPicking(false);
    setListing(l);
    setEditing(null);
  }, []);
  const [search, setSearch] = useState("");

  // ?add=1 opens a new service (the setup button, from any page)
  const add = params.get("add");
  useEffect(() => {
    if (!add || !branchId) return;
    if (canEdit) setPicking(true);
    setParams((p) => {
      p.delete("add");
      return p;
    }, { replace: true });
  }, [add, branchId, canEdit, setParams]);

  const groups = useMemo(() => {
    const rows = services.filter((p) => !search || p.name.toLowerCase().includes(search.toLowerCase()));
    const byCategory = new Map<string, OwnProductRow[]>();
    for (const r of rows) byCategory.set(r.category, [...(byCategory.get(r.category) ?? []), r]);
    return [...byCategory.entries()];
  }, [services, search]);

  // Nothing here yet: the page has one way forward, not three
  const empty = !isLoading && !error && services.length === 0;
  const tools = canEdit && !(empty && step);

  if (!branchId) {
    return (
      <div className="p-6">
        <PageHeader title="Pricing" description="Choose a branch to set its prices" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <PageHeader
        title="Pricing"
        description="What your shop prints and what it costs. Changes go live as soon as you save."
        actions={
          tools ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" icon={Plus} onClick={() => setPicking(true)}>New service</Button>
              <Button icon={Sparkles} onClick={() => setAssistantOpen(true)}>Set up with AI</Button>
            </div>
          ) : undefined
        }
      />

      {tools && (
        <button
          type="button"
          onClick={() => setAssistantOpen(true)}
          className={cn(
            "w-full text-left rounded-2xl border p-4 sm:p-5 flex items-center gap-4 transition-shadow hover:shadow-md",
            t.isDark ? "border-amber-500/30 bg-gradient-to-r from-amber-500/10 to-transparent" : "border-amber-200 bg-gradient-to-r from-amber-50 to-white",
          )}
        >
          <span className="w-11 h-11 rounded-xl bg-amber-400 text-gray-900 flex items-center justify-center shrink-0"><Sparkles size={22} /></span>
          <span className="flex-1 min-w-0">
            <span className={cn("block text-sm font-semibold", t.text)}>
              {services.length ? "Add more services or update prices with AI" : "Let AI set up your services and prices"}
            </span>
            <span className={cn("block text-xs mt-0.5", t.textSecondary)}>
              Upload your Excel price list or just describe what you print. The assistant builds your services and prices — you check them before they go live.
            </span>
          </span>
          <span className={cn("hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold rounded-lg px-3 py-2", t.isDark ? "bg-gray-800 text-amber-300" : "bg-white text-amber-700 border border-amber-200")}>
            <Upload size={14} /> Upload price list
          </span>
        </button>
      )}

      {services.length > 5 && (
        <div className="relative max-w-sm">
          <Search size={16} className={cn("absolute left-3 top-1/2 -translate-y-1/2", t.textTertiary)} />
          <input
            className={cn("w-full pl-9 pr-3 py-2 rounded-lg border text-sm", t.input)}
            placeholder="Search services"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}

      {!isLoading && unfinished.length > 0 && (
        <div>
          <p className={cn("text-xs font-semibold uppercase tracking-wide mb-1.5", t.textSecondary)}>Not finished</p>
          <Card padding="none">
            <div className={cn("divide-y", t.isDark ? "divide-gray-700" : "divide-gray-100")}>
              {unfinished.map((d) => (
                <div key={d.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex-1 min-w-0">
                    <p className={cn("text-sm font-medium truncate", t.text)}>{d.name || "New service"}</p>
                    <p className={cn("text-xs", t.textSecondary)}>Kept on this device. Customers can't see it yet.</p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => {
                    if (!window.confirm(`Discard ${d.name || "this service"}? What you entered will be lost.`)) return;
                    removeDraft(branchId, d.id);
                    setDiscarded((n) => n + 1);
                  }}>Discard</Button>
                  <Button size="sm" onClick={() => { setDraftId(d.id); setEditing(null); }}>Continue</Button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {isLoading ? (
        <p className={cn("text-sm", t.textSecondary)}>Loading…</p>
      ) : error ? (
        <p className="text-sm text-red-500">{pricingError(error).message}</p>
      ) : services.length === 0 ? (
        step ? (
          <SetupEmpty
            step={step}
            secondary={
              step === "services" && canEdit ? (
                <button type="button" onClick={() => setAssistantOpen(true)} className={cn("py-1 text-sm hover:underline", t.textSecondary)}>
                  Or upload a price list
                </button>
              ) : undefined
            }
          />
        ) : (
          <EmptyState art="services" title="No services yet" description="Add what you print and what it costs." />
        )
      ) : groups.length === 0 ? (
        <p className={cn("text-sm", t.textSecondary)}>None match your search.</p>
      ) : (
        groups.map(([category, rows]) => (
          <div key={category}>
            <p className={cn("text-xs font-semibold uppercase tracking-wide mb-1.5", t.textSecondary)}>{category}</p>
            <Card padding="none">
              <div className={cn("divide-y", t.isDark ? "divide-gray-700" : "divide-gray-100")}>
                {rows.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex-1 min-w-0">
                      <p className={cn("text-sm font-medium truncate", t.text)}>{r.name}</p>
                      <p className={cn("text-xs", t.textSecondary)}>
                        {drafts.some((d) => d.id === r.id)
                          ? "You have unsaved changes"
                          : !r.priced && !r.onSale
                            ? "Add prices so customers can order it"
                            : [r.subCategory, r.pricingUnit && `Priced ${UNIT_LABEL[r.pricingUnit]}`].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    {r.onSale ? <Badge color="green">On sale</Badge> : <Badge color="amber">Not on sale</Badge>}
                    <Button size="sm" variant="secondary" onClick={() => setEditing(r)}>{canEdit ? "Edit" : "View"}</Button>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        ))
      )}

      {picking && <NewServicePicker branchId={branchId} onPicked={picked} onClose={() => setPicking(false)} />}
      {editing !== undefined && (
        <OwnProductEditor
          branchId={branchId}
          row={editing}
          listing={editing === null ? listing : undefined}
          draftId={editing === null ? draftId : undefined}
          canEdit={canEdit}
          onClose={() => {
            setEditing(undefined);
            setListing(undefined);
            setDraftId(undefined);
          }}
        />
      )}
      {assistantOpen && <PricingAssistant branchId={branchId} onClose={() => setAssistantOpen(false)} />}
    </div>
  );
}
