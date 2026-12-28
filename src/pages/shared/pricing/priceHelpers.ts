import type { PriceEntry, ProductDefinition } from "../../../services/api/shopPricing";

const BOTH_SIDES = /front\s*(and|&|\+|\/|n)\s*back|\b(both|double|two|2)[\s-]*side|duplex/i;
const ONE_SIDE = /\b(front|back)\b|\b(single|one|1)[\s-]*side/i;

/** How many sides an option prints on, from its name ("Front and back" → 2) */
export const sidesFromName = (name: string): 1 | 2 | undefined => (BOTH_SIDES.test(name) ? 2 : ONE_SIDE.test(name) ? 1 : undefined);

/** Is this the choice between one side and both? */
export const isSidesChoice = (c: { name: string; options: Array<{ name: string; sides?: 1 | 2 }> }) =>
  /\bsides?\b|\bsided\b/i.test(c.name) || c.options.some((o) => o.sides || BOTH_SIDES.test(o.name));

const signature = (match: Record<string, string>) => JSON.stringify(Object.entries(match).sort(([a], [b]) => a.localeCompare(b)));

/** Rows whose options repeat an earlier row's */
export function repeatedRows(entries: PriceEntry[]): Set<number> {
  const seen = new Set<string>();
  const out = new Set<number>();
  entries.forEach((e, i) => {
    const s = signature(e.match ?? {});
    if (seen.has(s)) out.add(i);
    seen.add(s);
  });
  return out;
}

/** "A4, Colour, Front only" */
export function matchLabel(attributes: ProductDefinition["attributes"], match: Record<string, string>) {
  const names = attributes.filter((a) => match[a.key]).map((a) => a.options.find((o) => o.key === match[a.key])?.name ?? match[a.key]);
  return names.length ? names.join(", ") : "everything else";
}

type Attr = ProductDefinition["attributes"][number];

/** Is it a row for "everything else"? */
export const isBase = (e: PriceEntry) => Object.keys(e.match ?? {}).length === 0;

/** An attribute's answers in the price table; leaving out an optional one is an answer too */
export const answersOf = (a: Attr): Array<{ key: string | null; name: string }> => [
  ...a.options.map((o) => ({ key: o.key, name: o.name })),
  ...(a.required ? [] : [{ key: null, name: `No ${a.name.toLowerCase()}` }]),
];

/** How many prices the table would hold */
export const tableSize = (over: Attr[]) => (over.length ? over.reduce((n, a) => n * answersOf(a).length, 1) : 0);

/** Every combination of the answers, once each, the last attribute changing fastest */
export function combinations(over: Attr[]): Array<{ match: Record<string, string>; names: string[] }> {
  let out: Array<{ match: Record<string, string>; names: string[] }> = [{ match: {}, names: [] }];
  for (const a of over) {
    out = out.flatMap((c) => answersOf(a).map((o) => ({ match: o.key === null ? c.match : { ...c.match, [a.key]: o.key }, names: [...c.names, o.name] })));
  }
  return out;
}

/** The price customers pay for a combination: the row matching the most of it wins (as on the server) */
export function priceFor(entries: PriceEntry[], match: Record<string, string>): number | null {
  let best: PriceEntry | null = null;
  for (const e of entries) {
    if (!(e.unitPrice > 0) || !Object.entries(e.match ?? {}).every(([a, o]) => match[a] === o)) continue;
    if (!best || Object.keys(e.match).length > Object.keys(best.match).length) best = e;
  }
  return best?.unitPrice ?? null;
}

/** Rows for options that no longer exist price nothing: drop them */
export const livingEntries = (attributes: Attr[], entries: PriceEntry[]) =>
  entries.filter((e) => Object.entries(e.match ?? {}).every(([a, o]) => attributes.find((x) => x.key === a)?.options.some((x) => x.key === o)));

/** Also price by this attribute: each price so far is carried to all its options */
export function splitBy(entries: PriceEntry[], a: Attr): PriceEntry[] {
  if (!a.required) return entries;
  return entries.flatMap((e) => (isBase(e) ? [e] : a.options.map((o) => ({ ...e, match: { ...e.match, [a.key]: o.key } }))));
}

/** Stop pricing by this attribute. Prices that differed across its options are left blank, never guessed. */
export function mergeOver(entries: PriceEntry[], key: string): PriceEntry[] {
  const base = entries.filter(isBase);
  const groups = new Map<string, PriceEntry[]>();
  for (const e of entries.filter((x) => !isBase(x))) {
    const match = Object.fromEntries(Object.entries(e.match).filter(([a]) => a !== key));
    const s = signature(match);
    groups.set(s, [...(groups.get(s) ?? []), { ...e, match }]);
  }
  const merged = [...groups.values()].filter((g) => g.every((e) => e.unitPrice === g[0].unitPrice)).map((g) => g[0]);
  return [...base, ...merged.filter((e) => !isBase(e) || !base.length)];
}

export const sameMatch = (a: Record<string, string>, b: Record<string, string>) => signature(a) === signature(b);

/** Options or choices with the same name, which customers couldn't tell apart */
export function nameProblems(choices: Array<{ name: string; options: Array<{ name: string }> }>): string[] {
  const out: string[] = [];
  const twice = (names: string[]) => {
    const seen = new Set<string>();
    return [...new Set(names.map((n) => n.trim()).filter((n) => n && (seen.has(n.toLowerCase()) || !seen.add(n.toLowerCase()))))];
  };
  for (const n of twice(choices.map((c) => c.name))) out.push(`Two options are called ${n}. Rename or remove one.`);
  for (const c of choices) for (const n of twice(c.options.map((o) => o.name))) out.push(`${c.name || "An option"} lists ${n} twice. Remove one.`);
  return out;
}

/** What to fix before saving, so a new service is never saved without its prices */
export function priceProblems(attributes: ProductDefinition["attributes"], entries: PriceEntry[]): string[] {
  const out: string[] = [];
  for (const i of repeatedRows(entries)) out.push(`There are two prices for ${matchLabel(attributes, entries[i].match)}. Change or remove one.`);
  for (const e of entries) if (!(e.unitPrice > 0)) out.push(`Enter a price for ${matchLabel(attributes, e.match)}.`);
  if (!entries.length) out.push("Enter a price.");
  return [...new Set(out)];
}
