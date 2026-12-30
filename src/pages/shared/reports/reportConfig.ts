import {
	addDays,
	endOfMonth,
	endOfQuarter,
	endOfWeek,
	endOfYear,
	format,
	startOfMonth,
	startOfQuarter,
	startOfWeek,
	startOfYear,
	subDays,
	subMonths,
	subQuarters,
	subWeeks,
	subYears,
} from "date-fns";
import type {
	DatePreset,
	ReportConfig,
	ReportFormat,
	ReportGrain,
	ReportQueryRequest,
} from "../../../types/reports";

// ─── Dates ──────────────────────────────────────────────────────────────

export const DATE_PRESETS: { key: DatePreset; label: string }[] = [
	{ key: "today", label: "Today" },
	{ key: "yesterday", label: "Yesterday" },
	{ key: "last_7_days", label: "Last 7 days" },
	{ key: "last_30_days", label: "Last 30 days" },
	{ key: "last_90_days", label: "Last 90 days" },
	{ key: "this_week", label: "This week" },
	{ key: "last_week", label: "Last week" },
	{ key: "this_month", label: "This month" },
	{ key: "last_month", label: "Last month" },
	{ key: "this_quarter", label: "This quarter" },
	{ key: "last_quarter", label: "Last quarter" },
	{ key: "this_year", label: "This year" },
	{ key: "last_year", label: "Last year" },
	{ key: "last_12_months", label: "Last 12 months" },
];

const ymd = (d: Date) => format(d, "yyyy-MM-dd");
const WEEK = { weekStartsOn: 1 as const };

/** The actual dates of a range, worked out on the day the report runs */
export function resolveDateRange(range: ReportConfig["dateRange"], now = new Date()): { from: string; to: string } {
	switch (range.preset) {
		case "today": return { from: ymd(now), to: ymd(now) };
		case "yesterday": return { from: ymd(subDays(now, 1)), to: ymd(subDays(now, 1)) };
		case "last_7_days": return { from: ymd(subDays(now, 6)), to: ymd(now) };
		case "last_30_days": return { from: ymd(subDays(now, 29)), to: ymd(now) };
		case "last_90_days": return { from: ymd(subDays(now, 89)), to: ymd(now) };
		case "this_week": return { from: ymd(startOfWeek(now, WEEK)), to: ymd(now) };
		case "last_week": {
			const d = subWeeks(now, 1);
			return { from: ymd(startOfWeek(d, WEEK)), to: ymd(endOfWeek(d, WEEK)) };
		}
		case "this_month": return { from: ymd(startOfMonth(now)), to: ymd(now) };
		case "last_month": {
			const d = subMonths(now, 1);
			return { from: ymd(startOfMonth(d)), to: ymd(endOfMonth(d)) };
		}
		case "this_quarter": return { from: ymd(startOfQuarter(now)), to: ymd(now) };
		case "last_quarter": {
			const d = subQuarters(now, 1);
			return { from: ymd(startOfQuarter(d)), to: ymd(endOfQuarter(d)) };
		}
		case "this_year": return { from: ymd(startOfYear(now)), to: ymd(now) };
		case "last_year": {
			const d = subYears(now, 1);
			return { from: ymd(startOfYear(d)), to: ymd(endOfYear(d)) };
		}
		case "last_12_months": return { from: ymd(addDays(subMonths(now, 12), 1)), to: ymd(now) };
		case "custom":
		default:
			return {
				from: range.from || ymd(subDays(now, 29)),
				to: range.to || ymd(now),
			};
	}
}

export function presetLabel(range: ReportConfig["dateRange"]): string {
	if (range.preset !== "custom") return DATE_PRESETS.find((p) => p.key === range.preset)?.label ?? "Last 30 days";
	const { from, to } = resolveDateRange(range);
	return `${formatDay(from)} – ${formatDay(to)}`;
}

export function browserTimeZone(): string {
	try {
		return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
	} catch {
		return "UTC";
	}
}

export function toQuery(config: ReportConfig): ReportQueryRequest {
	const { from, to } = resolveDateRange(config.dateRange);
	return {
		dataset: config.dataset,
		measures: config.measures,
		dimensions: config.dimensions,
		filters: config.filters.filter((f) => f.values.length > 0),
		from,
		to,
		timezone: browserTimeZone(),
		compare: config.compare,
		branchIds: config.branchIds,
		sort: config.sort ?? undefined,
		limit: config.limit,
	};
}

// ─── Formatting ─────────────────────────────────────────────────────────

const CURRENCY_SYMBOLS: Record<string, string> = { GHS: "GH₵", NGN: "₦", KES: "KSh ", ZAR: "R", USD: "$" };

export function formatDay(iso: string): string {
	const d = new Date(`${iso}T00:00:00`);
	return Number.isNaN(d.getTime()) ? iso : format(d, "d MMM yyyy");
}

/** A date grouping value shown the way people say it: "3 Nov", "Nov 2026", "Q4 2026" */
export function formatPeriod(iso: string, grain?: ReportGrain | null, short = false): string {
	const d = new Date(`${iso}T00:00:00`);
	if (Number.isNaN(d.getTime())) return iso;
	switch (grain) {
		case "week": return short ? format(d, "d MMM") : `Week of ${format(d, "d MMM yyyy")}`;
		case "month": return format(d, short ? "MMM yy" : "MMMM yyyy");
		case "quarter": return `Q${Math.floor(d.getMonth() / 3) + 1} ${format(d, short ? "yy" : "yyyy")}`;
		case "year": return format(d, "yyyy");
		default: return format(d, short ? "d MMM" : "EEE d MMM yyyy");
	}
}

export function formatValue(
	value: unknown,
	fmt: ReportFormat,
	currency: string | null,
	opts: { compact?: boolean; grain?: ReportGrain | null; wholeAbove?: number } = {},
): string {
	if (value === null || value === undefined || value === "") return "—";
	if (fmt === "date") return formatPeriod(String(value), opts.grain, opts.compact);
	if (fmt === "text") return String(value);
	const n = Number(value);
	if (!Number.isFinite(n)) return String(value);
	const number = (digits: number) =>
		opts.compact && Math.abs(n) >= 1_000
			? new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n)
			: n.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits });
	if (fmt === "currency") {
		const symbol = currency ? CURRENCY_SYMBOLS[currency] ?? `${currency} ` : "";
		const whole = opts.compact || (opts.wholeAbove !== undefined && Math.abs(n) >= opts.wholeAbove);
		return `${n < 0 ? "-" : ""}${symbol}${number(whole ? 0 : 2).replace("-", "")}`;
	}
	if (fmt === "percent") return `${n.toLocaleString("en", { maximumFractionDigits: 1 })}%`;
	return number(Number.isInteger(n) ? 0 : 2);
}

/** Change against the previous period, as a percentage; null when there's nothing to compare */
export function percentChange(now: number, before: number | undefined): number | null {
	if (before === undefined || before === null) return null;
	if (before === 0) return now === 0 ? 0 : null;
	return ((now - before) / Math.abs(before)) * 100;
}

// ─── Templates ──────────────────────────────────────────────────────────

export interface ReportTemplate {
	key: string;
	name: string;
	description: string;
	/** Matches an icon in TemplateIcon */
	icon: "trend" | "calendar" | "package" | "layers" | "users" | "building" | "receipt" | "clock" | "card" | "truck" | "chat" | "banknote" | "tag";
	/** Only offered when the user can see more than one branch */
	multiBranch?: boolean;
	config: ReportConfig;
}

const base = (c: Partial<ReportConfig> & Pick<ReportConfig, "dataset" | "measures">): ReportConfig => ({
	dimensions: [],
	filters: [],
	dateRange: { preset: "last_30_days" },
	compare: true,
	branchIds: [],
	chart: "bar",
	sort: null,
	limit: 1000,
	...c,
});

export const REPORT_TEMPLATES: ReportTemplate[] = [
	{
		key: "sales_overview",
		name: "Sales overview",
		description: "Revenue, orders and average order value, day by day",
		icon: "trend",
		config: base({ dataset: "orders", measures: ["revenue", "paid_orders", "avg_order_value", "customers"], dimensions: ["day"], chart: "area" }),
	},
	{
		key: "monthly_sales",
		name: "Monthly sales",
		description: "How each month compares over the last year",
		icon: "calendar",
		config: base({ dataset: "orders", measures: ["revenue", "paid_orders", "avg_order_value"], dimensions: ["month"], dateRange: { preset: "last_12_months" }, compare: false }),
	},
	{
		key: "best_sellers",
		name: "Best-selling products",
		description: "Which products bring in the most money",
		icon: "package",
		config: base({ dataset: "items", measures: ["item_revenue", "units_sold", "item_orders"], dimensions: ["product"], sort: { key: "item_revenue", direction: "desc" } }),
	},
	{
		key: "categories",
		name: "Sales by category",
		description: "Revenue and quantity for each category",
		icon: "layers",
		config: base({ dataset: "items", measures: ["item_revenue", "units_sold"], dimensions: ["category"] }),
	},
	{
		key: "top_customers",
		name: "Top customers",
		description: "Who spends the most with you",
		icon: "users",
		config: base({ dataset: "orders", measures: ["revenue", "paid_orders", "avg_order_value"], dimensions: ["customer"], chart: "table", dateRange: { preset: "this_year" }, compare: false, sort: { key: "revenue", direction: "desc" }, limit: 100 }),
	},
	{
		key: "branch_comparison",
		name: "Branch comparison",
		description: "Revenue and orders side by side for each branch",
		icon: "building",
		multiBranch: true,
		config: base({ dataset: "orders", measures: ["revenue", "paid_orders", "avg_order_value", "cancellation_rate"], dimensions: ["branch"], dateRange: { preset: "this_month" } }),
	},
	{
		key: "order_status",
		name: "Orders by status",
		description: "Where your orders are, and what's still unpaid",
		icon: "receipt",
		config: base({ dataset: "orders", measures: ["orders", "unpaid_value"], dimensions: ["status"], compare: false }),
	},
	{
		key: "busiest_times",
		name: "Busiest days",
		description: "Which days of the week bring the most orders",
		icon: "clock",
		config: base({ dataset: "orders", measures: ["orders", "revenue"], dimensions: ["weekday"], dateRange: { preset: "last_90_days" }, compare: false }),
	},
	{
		key: "payment_methods",
		name: "Payment methods",
		description: "How your customers pay",
		icon: "card",
		config: base({ dataset: "orders", measures: ["revenue", "paid_orders"], dimensions: ["payment_type"] }),
	},
	{
		key: "sales_channels",
		name: "Walk-in and online sales",
		description: "What your counter brings in next to your orders",
		icon: "receipt",
		config: base({ dataset: "orders", measures: ["revenue", "paid_orders"], dimensions: ["channel"] }),
	},
	{
		key: "delivery_pickup",
		name: "Delivery and pickup",
		description: "How orders reach your customers",
		icon: "truck",
		config: base({ dataset: "orders", measures: ["paid_orders", "revenue"], dimensions: ["fulfilment"] }),
	},
	{
		key: "whatsapp_quotes",
		name: "WhatsApp quotes",
		description: "Quotes sent, paid and money collected, week by week",
		icon: "chat",
		config: base({ dataset: "quotes", measures: ["quotes_sent", "quotes_paid", "quote_conversion", "quote_collected"], dimensions: ["week"], chart: "line", dateRange: { preset: "last_90_days" } }),
	},
	{
		key: "earnings",
		name: "Earnings after fees",
		description: "Revenue, commission, payment fees and what you keep",
		icon: "banknote",
		config: base({ dataset: "orders", measures: ["revenue", "commission", "card_fees", "net_revenue"], dimensions: ["month"], dateRange: { preset: "this_year" }, compare: false }),
	},
	{
		key: "discounts",
		name: "Discount codes",
		description: "How much each discount code gave away and brought in",
		icon: "tag",
		config: base({ dataset: "orders", measures: ["discounts", "paid_orders", "revenue"], dimensions: ["discount_code"], chart: "table" }),
	},
];

export const BLANK_CONFIG: ReportConfig = base({ dataset: "orders", measures: ["revenue", "paid_orders"], dimensions: ["day"], chart: "area" });

/** Compare two configs, ignoring key order */
export function sameConfig(a: ReportConfig, b: ReportConfig): boolean {
	const norm = (c: ReportConfig) =>
		JSON.stringify({
			...c,
			filters: [...c.filters].filter((f) => f.values.length).sort((x, y) => x.field.localeCompare(y.field)),
			branchIds: [...c.branchIds].sort(),
		});
	return norm(a) === norm(b);
}

export function errorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
	const e = err as { response?: { data?: { message?: string } }; message?: string };
	return e?.response?.data?.message || (e?.message && !e.message.startsWith("Request failed") ? e.message : fallback);
}
