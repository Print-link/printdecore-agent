import { useState } from "react";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import { Button } from "../../../components/ui";
import { ChevronDown, Plus, Trash2 } from "../../../components/icons";
import { Tooltip } from "../../../components/shared/Tooltip";
import { UNIT_LABEL, type PriceEntry, type PriceModifier, type ProductDefinition } from "../../../services/api/shopPricing";
import { Block } from "./parts";
import { isBase, matchLabel } from "./priceHelpers";
import { PriceInput } from "./PriceInput";
import { PriceTable } from "./PriceTable";

const blankEntry = (): PriceEntry => ({ match: {}, unitPrice: 0, breaks: [], breakBasis: "quantity", setupFee: 0, minimumCharge: 0 });
const breaksText = (e: PriceEntry) => e.breaks.map((b) => `${b.min}:${b.unitPrice}`).join("; ");
const parseBreaks = (s: string) => {
  if (!s.trim()) return [];
  const out = [];
  for (const part of s.split(/[;,]/).map((p) => p.trim()).filter(Boolean)) {
    const [min, price] = part.split(":").map((x) => Number(x.trim()));
    if (!(min > 0) || !(price > 0)) return null;
    out.push({ min, unitPrice: price });
  }
  return out.sort((a, b) => a.min - b.min);
};

const EXTRA_KINDS: Array<{ kind: PriceModifier["kind"]; label: string; paged?: boolean }> = [
  { kind: "per_item", label: "each copy" },
  { kind: "per_order", label: "once per order" },
  { kind: "percent", label: "% of the price" },
  { kind: "per_side", label: "each printed side", paged: true },
];

const TIPS = {
  bulk: (
    <>
      A lower price for bigger orders. Write <b>from:price</b> pairs separated by “;”. For example, <b>100:0.85; 250:0.70</b> charges 0.85 each
      from 100 and 0.70 each from 250.
    </>
  ),
  setup: <>A one-off fee added once per order, however many copies — for file prep or machine setup.</>,
  minimum: <>The least an order can cost. A smaller order is raised to this amount.</>,
};

/**
 * A service's prices, kept simple: one price per unit, and — only if some
 * options change it — a table with every combination once. Bulk prices, setup fees,
 * minimums, option extras and rules wait under "More pricing options".
 */
export function SimplePrices({
  product,
  entries,
  modifiers,
  onChange,
  canEdit,
  more,
}: {
  product: ProductDefinition;
  entries: PriceEntry[];
  modifiers: PriceModifier[];
  onChange: (next: { entries: PriceEntry[]; modifiers: PriceModifier[] }) => void;
  canEdit: boolean;
  /** Extra settings shown inside "More pricing options" (the rules editor) */
  more?: React.ReactNode;
}) {
  const t = useThemeClasses();
  const cell = cn("px-2 py-1.5 rounded-md border text-sm w-full", t.input);
  const unit = UNIT_LABEL[product.pricingUnit];
  const matchable = product.attributes.filter((a) => a.selection === "one" && a.options.length);
  const optionLabels = product.attributes.flatMap((a) => a.options.map((o) => ({ key: `${a.key}:${o.key}`, label: `${a.name}: ${o.name}` })));
  const paged = product.pricingUnit === "side" || product.pricingUnit === "sheet";

  const baseIndex = entries.findIndex(isBase);
  const combos = entries.filter((e) => !isBase(e));
  const hasMore = entries.some((e) => e.breaks.length || e.setupFee || e.minimumCharge) || modifiers.length > 0;
  const [showMore, setShowMore] = useState(hasMore);
  /** Bulk prices as typed, per row, until they parse */
  const [breakDrafts, setBreakDrafts] = useState<Record<number, string>>({});

  const setEntries = (next: PriceEntry[]) => onChange({ entries: next, modifiers });
  const setEntry = (i: number, e: PriceEntry) => setEntries(entries.map((x, j) => (j === i ? e : x)));
  const setModifiers = (next: PriceModifier[]) => onChange({ entries, modifiers: next });
  /** Which price the bulk, setup and minimum boxes are for */
  const [detailFor, setDetailFor] = useState(0);
  const detailIndex = Math.min(detailFor, entries.length - 1);
  const detail = entries[detailIndex];

  const setBase = (price: number) => {
    const base = entries[baseIndex];
    if (!base) return price > 0 ? setEntries([{ ...blankEntry(), unitPrice: price }, ...entries]) : undefined;
    // Cleared: gone, unless it carries bulk prices or fees
    if (!(price > 0) && !base.breaks.length && !base.setupFee && !base.minimumCharge) return setEntries(entries.filter((e) => e !== base));
    setEntry(baseIndex, { ...base, unitPrice: price });
  };

  const moreFields = (e: PriceEntry, i: number) =>
    (
      <div className="flex flex-wrap gap-2 mt-2">
        <label className="text-xs flex-1 min-w-[180px]">
          <span className={cn(t.textSecondary, "inline-flex items-center gap-1")}>
            Cheaper in bulk (from:price) <Tooltip label="About bulk prices" content={TIPS.bulk} />
          </span>
          {(() => {
            const text = breakDrafts[i] ?? breaksText(e);
            const bad = parseBreaks(text) === null;
            return (
              <input
                className={cn(cell, "mt-0.5", bad && "border-red-400")}
                disabled={!canEdit}
                placeholder="e.g. 100:0.85; 250:0.70"
                value={text}
                onChange={(ev) => {
                  setBreakDrafts({ ...breakDrafts, [i]: ev.target.value });
                  const parsed = parseBreaks(ev.target.value);
                  if (parsed) setEntry(i, { ...e, breaks: parsed });
                }}
              />
            );
          })()}
        </label>
        <label className="text-xs w-24">
          <span className={cn(t.textSecondary, "inline-flex items-center gap-1")}>
            Setup fee <Tooltip label="About setup" content={TIPS.setup} />
          </span>
          <input type="number" min="0" step="0.01" className={cn(cell, "mt-0.5")} disabled={!canEdit} value={e.setupFee || ""} placeholder="0"
            onChange={(ev) => setEntry(i, { ...e, setupFee: Number(ev.target.value) || 0 })} />
        </label>
        <label className="text-xs w-24">
          <span className={cn(t.textSecondary, "inline-flex items-center gap-1")}>
            Minimum <Tooltip label="About the minimum" content={TIPS.minimum} />
          </span>
          <input type="number" min="0" step="0.01" className={cn(cell, "mt-0.5")} disabled={!canEdit} value={e.minimumCharge || ""} placeholder="0"
            onChange={(ev) => setEntry(i, { ...e, minimumCharge: Number(ev.target.value) || 0 })} />
        </label>
      </div>
    );

  return (
    <Block title="Price">
      <div className="space-y-4">
        <label className="text-xs block max-w-[220px]">
          <span className={t.textSecondary}>{combos.length ? `Price ${unit} for anything left blank` : `Price ${unit}`}</span>
          <PriceInput className={cn(cell, "mt-0.5 text-base")} disabled={!canEdit} placeholder={combos.length ? "Optional" : "e.g. 0.50"}
            value={baseIndex >= 0 ? entries[baseIndex].unitPrice : 0} onChange={setBase} />
        </label>

        {matchable.length > 0 && <PriceTable attributes={matchable} entries={entries} canEdit={canEdit} onChange={setEntries} />}

        <div className={cn("border-t pt-3", t.border)}>
          <button type="button" className={cn("text-sm font-medium inline-flex items-center gap-1", t.text)} onClick={() => setShowMore(!showMore)} aria-expanded={showMore}>
            <ChevronDown size={16} className={cn("transition-transform", !showMore && "-rotate-90")} />
            More pricing options
          </button>
          {!showMore ? (
            <p className={cn("text-xs mt-1", t.textSecondary)}>Bulk prices, setup fee, minimum, extras.</p>
          ) : (
            <div className="space-y-5 mt-3">
              {detail && (
                <div>
                  {entries.length > 1 && (
                    <label className="text-xs block">
                      <span className={t.textSecondary}>Bulk price, setup fee and minimum for</span>
                      <select className={cn(cell, "mt-0.5")} value={detailIndex} onChange={(ev) => setDetailFor(Number(ev.target.value))}>
                        {entries.map((e, i) => <option key={i} value={i}>{isBase(e) ? "Anything left blank" : matchLabel(product.attributes, e.match)}</option>)}
                      </select>
                    </label>
                  )}
                  {moreFields(detail, detailIndex)}
                  {entries.length > 1 && canEdit && (
                    <button type="button" className={cn("text-xs underline mt-2", t.textSecondary)}
                      onClick={() => setEntries(entries.map((e) => ({ ...e, setupFee: detail.setupFee, minimumCharge: detail.minimumCharge })))}>
                      Use this setup fee and minimum for every price
                    </button>
                  )}
                </div>
              )}
              {optionLabels.length > 0 && (
                <div className="space-y-2">
                  <p className={cn("text-xs font-medium", t.text)}>Extras for options</p>
                  {modifiers.map((m, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2">
                      <select className={cn(cell, "w-auto flex-1 min-w-[160px]")} disabled={!canEdit} value={m.optionKey}
                        onChange={(ev) => setModifiers(modifiers.map((x, j) => (j === i ? { ...x, optionKey: ev.target.value } : x)))}>
                        {!optionLabels.some((o) => o.key === m.optionKey) && <option value={m.optionKey}>{m.optionKey}</option>}
                        {optionLabels.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
                      </select>
                      <input type="number" step="0.01" className={cn(cell, "w-24")} disabled={!canEdit} value={m.amount}
                        onChange={(ev) => setModifiers(modifiers.map((x, j) => (j === i ? { ...x, amount: Number(ev.target.value) || 0 } : x)))} />
                      <select className={cn(cell, "w-auto")} disabled={!canEdit} value={m.kind}
                        onChange={(ev) => setModifiers(modifiers.map((x, j) => (j === i ? { ...x, kind: ev.target.value as PriceModifier["kind"] } : x)))}>
                        {EXTRA_KINDS.filter((k) => !k.paged || paged || k.kind === m.kind).map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
                        {m.kind === "per_measure" && <option value="per_measure">{unit}</option>}
                      </select>
                      {canEdit && (
                        <button type="button" className="p-1.5 text-red-500" aria-label="Remove extra" onClick={() => setModifiers(modifiers.filter((_, j) => j !== i))}>
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                  {canEdit && (
                    <Button size="sm" variant="ghost" icon={Plus} onClick={() => setModifiers([...modifiers, { optionKey: optionLabels[0].key, kind: "per_item", amount: 0 }])}>
                      Add an extra
                    </Button>
                  )}
                </div>
              )}
              {more}
            </div>
          )}
        </div>
      </div>
    </Block>
  );
}
