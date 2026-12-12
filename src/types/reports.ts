export interface RevenueByStatus {
	status: string;
	orderCount: number;
	revenue: number;
}

export interface CategoryPerformance {
	categoryName: string;
	serviceName: string;
	orderCount: number;
	itemCount: number;
	revenue: number;
}

export interface DailyRevenueTrend {
	date: string;
	orderCount: number;
	revenue: number;
}

export interface OrderItemDetail {
	serviceName: string;
	categoryName: string;
	quantity: number;
	width?: number;
	height?: number;
	measurementUnit: string;
	calculatedPrice: number;
}

export interface OrderDetail {
	orderId: string;
	customerName: string;
	customerEmail: string;
	customerPhone: string;
	status: string;
	totalPrice: number;
	createdAt: string;
	items: OrderItemDetail[];
}

export interface WhatsAppQuoteSummary {
	totalQuotes: number;
	paidQuotes: number;
	pendingQuotes: number;
	declinedQuotes: number;
	expiredQuotes: number;
	quoteRevenue: number;
	conversionRate: number;
	quotesByCategory: Array<{ category: string; count: number; revenue: number }>;
}

export interface BranchRevenueReport {
	branch: {
		name: string;
		address: string;
		phone: string;
		email: string;
	};
	period: {
		startDate: string;
		endDate: string;
	};
	summary: {
		totalRevenue: number;
		totalOrders: number;
		averageOrderValue: number;
		paidRevenue: number;
		pendingRevenue: number;
	};
	revenueByStatus: RevenueByStatus[];
	categoryPerformance: CategoryPerformance[];
	dailyTrend: DailyRevenueTrend[];
	orders: OrderDetail[];
	whatsappQuotes?: WhatsAppQuoteSummary;
	generatedAt: string;
}

// ─── Custom reports ─────────────────────────────────────────────────────

export type ReportFormat = "text" | "date" | "number" | "currency" | "percent";
export type ReportGrain = "day" | "week" | "month" | "quarter" | "year";
export type ReportChart = "table" | "bar" | "line" | "area";

export interface CatalogOption {
	value: string;
	label: string;
	count?: number;
}

export interface CatalogDataset {
	key: string;
	label: string;
	description: string;
	dimensions: { key: string; label: string; format: ReportFormat; grain: ReportGrain | null }[];
	measures: { key: string; label: string; description: string; format: ReportFormat; higherIsBetter: boolean }[];
	filters: { key: string; label: string; options: CatalogOption[] | null }[];
}

export interface ReportCatalog {
	datasets: CatalogDataset[];
	branches: { id: string; name: string; currency: string }[];
}

export type DatePreset =
	| "today"
	| "yesterday"
	| "last_7_days"
	| "last_30_days"
	| "last_90_days"
	| "this_week"
	| "last_week"
	| "this_month"
	| "last_month"
	| "this_quarter"
	| "last_quarter"
	| "this_year"
	| "last_year"
	| "last_12_months"
	| "custom";

/** Everything that defines a report. Saved as-is; the date range stays relative unless custom. */
export interface ReportConfig {
	dataset: string;
	measures: string[];
	dimensions: string[];
	filters: { field: string; values: string[] }[];
	dateRange: { preset: DatePreset; from?: string; to?: string };
	compare: boolean;
	/** Empty means every branch the user can see */
	branchIds: string[];
	chart: ReportChart;
	sort: { key: string; direction: "asc" | "desc" } | null;
	limit: number;
}

export interface ReportColumn {
	key: string;
	label: string;
	kind: "dimension" | "measure";
	format: ReportFormat;
	grain?: ReportGrain | null;
	higherIsBetter?: boolean;
	description?: string;
}

export interface ReportResult {
	columns: ReportColumn[];
	rows: Record<string, string | number | null>[];
	totals: Record<string, number>;
	previousTotals: Record<string, number> | null;
	period: { from: string; to: string };
	previousPeriod: { from: string; to: string } | null;
	timezone: string;
	currency: string | null;
	branches: { id: string; name: string }[];
	truncated: boolean;
	generatedAt: string;
}

export interface SavedReport {
	id: string;
	name: string;
	description: string | null;
	config: ReportConfig;
	visibility: "private" | "team";
	isPinned: boolean;
	isOwner: boolean;
	createdByName: string | null;
	lastRunAt: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface ReportQueryRequest {
	dataset: string;
	measures: string[];
	dimensions: string[];
	filters: { field: string; values: string[] }[];
	from: string;
	to: string;
	timezone: string;
	compare: boolean;
	branchIds: string[];
	sort?: { key: string; direction: "asc" | "desc" };
	limit: number;
}
