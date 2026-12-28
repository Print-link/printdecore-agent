import { Fragment, useRef, useState } from "react";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import { Trash2 } from "../../../components/icons";
import type { PriceEntry, ProductDefinition } from "../../../services/api/shopPricing";
import { PriceInput } from "./PriceInput";
import { answersOf, combinations, isBase, matchLabel, mergeOver, priceFor, sameMatch, splitBy, tableSize } from "./priceHelpers";

const MAX_PRICES = 400;
/** More answers than this make rows, not columns */
const MAX_COLUMNS = 4;

/**
 * Prices that depend on options. The shop picks which options change the
 * price and gets a table with every combination once, so two prices for the
 * same thing can't be entered and none is overlooked.
 */
export function PriceTable({
  attributes,
  entries,
  canEdit,
  onChange,
}: {
  attributes: ProductDefinition["attributes"];
  entries: PriceEntry[];
  canEdit: boolean;
  onChange: (entries: PriceEntry[]) => void;
}) {
  const t = useThemeClasses();
  /** Chosen, but without a price yet */
  const [picked, setPicked] = useState<string[]>([]);
  /** Prices from before an option was switched off, to bring back if it's switched on again */
  const before = useRef(new Map<string, PriceEntry[]>());

  const inUse = (key: string) => picked.includes(key) || entries.some((e) => e.match?.[key]);
  const over = attributes.filter((a) => inUse(a.key));
  const idOf = (list: typeof attributes) => list.map((a) => a.key).join("|");

  const toggle = (a: (typeof attributes)[number]) => {
    const others = over.filter((x) => x.key !== a.key);
    before.current.set(idOf(over), entries);
    if (inUse(a.key)) {
      setPicked(others.map((x) => x.key));
      onChange(mergeOver(entries, a.key));
      return;
    }
    const next = attributes.filter((x) => x.key === a.key || others.includes(x));
    setPicked(next.map((x) => x.key));
    const base = entries.filter(isBase);
    const kept = before.current.get(idOf(next));
    onChange(kept ? [...base, ...kept.filter((e) => !isBase(e))] : splitBy(entries, a));
  };

  const setPrices = (changes: Array<{ match: Record<string, string>; price: number }>) => {
    let next = entries;
    for (const { match, price } of changes) {
      const at = next.findIndex((e) => sameMatch(e.match ?? {}, match));
      if (at < 0) {
        if (price > 0) next = [...next, { match, unitPrice: price, breaks: [], breakBasis: "quantity", setupFee: 0, minimumCharge: 0 }];
        continue;
      }
      const e = next[at];
      // A blank price with bulk prices or fees stays, so retyping it doesn't lose them
      const bare = !e.breaks.length && !e.setupFee && !e.minimumCharge;
      next = price > 0 || !bare ? next.map((x, i) => (i === at ? { ...x, unitPrice: price } : x)) : next.filter((_, i) => i !== at);
    }
    onChange(next);
  };

  const size = tableSize(over);
  const tooMany = size > MAX_PRICES;
  const last = over[over.length - 1];
  const columns = over.length > 1 && answersOf(last).length <= MAX_COLUMNS ? last : null;
  const rows = tooMany || !over.length ? [] : combinations(columns ? over.slice(0, -1) : over);
  const cells = columns ? answersOf(columns) : [{ key: null, name: "Price" }];
  const cellMatch = (row: Record<string, string>, key: string | null) => (columns && key !== null ? { ...row, [columns.key]: key } : row);
  const all = rows.flatMap((r) => cells.map((c) => cellMatch(r.match, c.key)));
  const unpriced = all.filter((m) => priceFor(entries, m) === null).length;
  // The table's own "everything else" cell (all options left out) is the main price above it
  const others = tooMany ? [] : entries.filter((e) => !isBase(e) && !all.some((m) => sameMatch(m, e.match)));

  /** Cells copied from Excel fill the table from the box they're pasted in */
  const paste = (ev: React.ClipboardEvent, r: number, c: number) => {
    const text = ev.clipboardData.getData("text");
    if (!/[\t\n]/.test(text.trim())) return;
    ev.preventDefault();
    const changes = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n").flatMap((line, i) =>
      line.split("\t").flatMap((v, j) => {
        const row = rows[r + i];
        const cell = cells[c + j];
        const price = Number(v.replace(/[^0-9.]/g, ""));
        return row && cell && price > 0 ? [{ match: cellMatch(row.match, cell.key), price }] : [];
      }),
    );
    setPrices(changes);
  };

  const cell = cn("w-full min-w-[76px] px-2 py-1.5 rounded-md border text-sm", t.input);
  const grouped = !!rows[0] && rows[0].names.length > 1;

  return (
    <div className="space-y-3">
      <div>
        <p className={cn("text-xs font-medium mb-1.5", t.text)}>What changes the price?</p>
        <div className="flex flex-wrap gap-1.5">
          {attributes.map((a) => {
            const on = inUse(a.key);
            return (
              <button key={a.key} type="button" aria-pressed={on} disabled={!canEdit} onClick={() => toggle(a)}
                className={cn("px-3 py-1.5 rounded-lg border text-sm font-medium transition-colors", on ? "bg-amber-400 border-amber-400 text-gray-900" : cn(t.border, t.textSecondary))}>
                {a.name}
              </button>
            );
          })}
        </div>
      </div>

      {tooMany && <p className="text-xs text-red-500">That makes {size} prices. Switch one option off and charge for it under Extras instead.</p>}

      {rows.length > 0 && (
        <div className={cn("rounded-lg border overflow-x-auto", t.border)}>
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={cn("text-left text-xs font-medium px-3 pt-2.5 pb-1", t.textSecondary)}>{(grouped ? over.slice(1, columns ? -1 : undefined) : [over[0]]).map((a) => a.name).join(", ")}</th>
                {cells.map((c) => <th key={c.name} className={cn("text-left text-xs font-medium px-1.5 pt-2.5 pb-1", t.textSecondary)}>{c.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <Fragment key={JSON.stringify(r.match) + i}>
                  {grouped && r.names[0] !== rows[i - 1]?.names[0] && (
                    <tr><th colSpan={cells.length + 1} className={cn("text-left text-xs font-semibold px-3 pt-3 pb-1", t.text)}>{r.names[0]}</th></tr>
                  )}
                  <tr>
                    <th scope="row" className={cn("text-left font-normal px-3 py-1", t.text)}>{(grouped ? r.names.slice(1) : r.names).join(", ")}</th>
                    {cells.map((c, j) => {
                      const match = cellMatch(r.match, c.key);
                      const own = entries.find((e) => sameMatch(e.match ?? {}, match));
                      const fallback = priceFor(entries.filter((e) => e !== own), match);
                      return (
                        <td key={c.name} className="px-1.5 py-1 last:pr-3">
                          <PriceInput className={cell} disabled={!canEdit} value={own?.unitPrice ?? 0} placeholder={fallback ? String(fallback) : "No price"}
                            aria-label={`Price for ${[...r.names, ...(columns ? [c.name] : [])].join(", ")}`}
                            onPaste={(ev) => paste(ev, i, j)} onChange={(price) => setPrices([{ match, price }])} />
                        </td>
                      );
                    })}
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
          <p className={cn("text-xs px-3 pt-1.5 pb-2.5", unpriced && canEdit ? "text-amber-600 dark:text-amber-400" : t.textSecondary)}>
            {unpriced
              ? `${unpriced} ${unpriced === 1 ? "combination has" : "combinations have"} no price. Customers can't order ${unpriced === 1 ? "it" : "them"}.`
              : "A blank box uses the price shown in grey. You can paste prices from Excel."}
          </p>
        </div>
      )}

      {others.length > 0 && (
        <div className="space-y-1.5">
          <p className={cn("text-xs font-medium", t.text)}>Used where the table is blank</p>
          {others.map((e) => (
            <div key={JSON.stringify(e.match)} className="flex items-center gap-2">
              <span className={cn("flex-1 min-w-0 text-sm truncate", t.text)}>{matchLabel(attributes, e.match)}</span>
              <span className="w-24"><PriceInput className={cell} disabled={!canEdit} value={e.unitPrice} aria-label={`Price for ${matchLabel(attributes, e.match)}`}
                onChange={(price) => onChange(entries.map((x) => (x === e ? { ...x, unitPrice: price } : x)))} /></span>
              {canEdit && (
                <button type="button" className="p-1.5 text-red-500" aria-label="Remove price" onClick={() => onChange(entries.filter((x) => x !== e))}><Trash2 size={16} /></button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
