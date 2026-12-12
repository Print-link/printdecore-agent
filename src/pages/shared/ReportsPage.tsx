import { useMemo, useState } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import {
	Plus,
	Search,
	Pin,
	PinSlash,
	Trash2,
	Users,
	Lock,
	TrendingUp,
	Calendar,
	Package,
	Layers,
	Building,
	Receipt,
	Clock,
	CreditCard,
	Truck,
	MessageSquare,
	Banknote,
	Tag,
	FileText,
	ChevronRight,
} from "../../components/icons";
import { Button, Modal } from "../../components/ui";
import { useThemeClasses } from "../../lib/theme";
import { cn } from "../../lib/utils";
import { apiService } from "../../services/api";
import { useToast } from "../../contexts/ToastContext";
import { usePermissions } from "../../hooks/usePermissions";
import type { SavedReport } from "../../types/reports";
import ReportBuilder from "./reports/ReportBuilder";
import { REPORT_TEMPLATES, errorMessage, presetLabel, type ReportTemplate } from "./reports/reportConfig";

const TEMPLATE_ICONS: Record<ReportTemplate["icon"], typeof TrendingUp> = {
	trend: TrendingUp,
	calendar: Calendar,
	package: Package,
	layers: Layers,
	users: Users,
	building: Building,
	receipt: Receipt,
	clock: Clock,
	card: CreditCard,
	truck: Truck,
	chat: MessageSquare,
	banknote: Banknote,
	tag: Tag,
};

const SOURCE_LABELS: Record<string, string> = { orders: "Sales", items: "Products", quotes: "WhatsApp quotes" };

type Tab = "all" | "mine" | "team";

function ReportsLibrary() {
	const t = useThemeClasses();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { success, error: showError } = useToast();
	const { isManager } = usePermissions();
	const [tab, setTab] = useState<Tab>("all");
	const [query, setQuery] = useState("");
	const [toDelete, setToDelete] = useState<SavedReport | null>(null);

	const catalogQuery = useQuery({ queryKey: ["reportCatalog"], queryFn: apiService.getReportCatalog, staleTime: 10 * 60_000 });
	const savedQuery = useQuery({ queryKey: ["savedReports"], queryFn: apiService.listSavedReports });
	const reports = useMemo(() => savedQuery.data ?? [], [savedQuery.data]);
	const multiBranch = (catalogQuery.data?.branches.length ?? 0) > 1;

	const pinMutation = useMutation({
		mutationFn: (r: SavedReport) => apiService.updateSavedReport(r.id, { isPinned: !r.isPinned }),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["savedReports"] }),
		onError: (err) => showError(errorMessage(err), "Couldn't pin the report"),
	});
	const deleteMutation = useMutation({
		mutationFn: (r: SavedReport) => apiService.deleteSavedReport(r.id),
		onSuccess: (_, r) => {
			queryClient.invalidateQueries({ queryKey: ["savedReports"] });
			success(`"${r.name}" was deleted.`, "Report deleted");
			setToDelete(null);
		},
		onError: (err) => showError(errorMessage(err), "Couldn't delete the report"),
	});

	const visible = reports.filter((r) => {
		if (tab === "mine" && !r.isOwner) return false;
		if (tab === "team" && r.visibility !== "team") return false;
		const q = query.trim().toLowerCase();
		return !q || r.name.toLowerCase().includes(q) || (r.description ?? "").toLowerCase().includes(q);
	});
	const templates = REPORT_TEMPLATES.filter((x) => !x.multiBranch || multiBranch);
	const canManage = (r: SavedReport) => r.isOwner || isManager;

	const card = t.isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200";

	return (
		<div className="space-y-8">
			<header className="flex flex-wrap items-end justify-between gap-4">
				<div>
					<h1 className={cn("text-2xl font-semibold tracking-tight", t.text)}>Reports</h1>
					<p className={cn("text-sm mt-1 max-w-xl", t.textSecondary)}>
						See how your shop is doing. Start from a template or build your own from sales, products and WhatsApp quotes, then save it for later or share it with your team.
					</p>
				</div>
				<Button icon={Plus} onClick={() => navigate("new")}>New report</Button>
			</header>

			{/* Saved reports */}
			<section aria-labelledby="saved-heading" className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex items-center gap-3">
						<h2 id="saved-heading" className={cn("text-base font-semibold", t.text)}>Saved reports</h2>
						{reports.length > 0 && (
							<div className={cn("inline-flex rounded-lg p-0.5", t.isDark ? "bg-gray-800" : "bg-gray-100")} role="tablist">
								{([
									["all", "All"],
									["mine", "Mine"],
									["team", "Shared"],
								] as const).map(([key, label]) => (
									<button
										key={key}
										role="tab"
										aria-selected={tab === key}
										onClick={() => setTab(key)}
										className={cn(
											"h-7 rounded-md px-3 text-xs font-medium",
											tab === key ? (t.isDark ? "bg-gray-700 text-white" : "bg-white text-gray-900 shadow-sm") : t.textSecondary,
										)}
									>
										{label}
									</button>
								))}
							</div>
						)}
					</div>
					{reports.length > 5 && (
						<div className="relative w-full sm:w-64">
							<Search size={15} className={cn("absolute left-3 top-1/2 -translate-y-1/2", t.textTertiary)} />
							<input
								type="search"
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								placeholder="Search reports"
								aria-label="Search reports"
								className={cn("w-full h-9 pl-9 pr-3 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-amber-400", t.input)}
							/>
						</div>
					)}
				</div>

				{savedQuery.isLoading ? (
					<div className={cn("rounded-2xl border h-32 animate-pulse", card)} />
				) : reports.length === 0 ? (
					<div className={cn("rounded-2xl border border-dashed px-6 py-8 text-center", t.isDark ? "border-gray-700" : "border-gray-300")}>
						<FileText size={28} className={cn("mx-auto", t.textTertiary)} />
						<p className={cn("mt-2 text-sm font-medium", t.text)}>No saved reports yet</p>
						<p className={cn("mt-1 text-sm", t.textSecondary)}>Open a template below, adjust it, and press Save to keep it here.</p>
					</div>
				) : visible.length === 0 ? (
					<p className={cn("text-sm py-6 text-center", t.textSecondary)}>No reports match.</p>
				) : (
					<ul className={cn("rounded-2xl border divide-y overflow-hidden", card, t.isDark ? "divide-gray-700" : "divide-gray-100")}>
						{visible.map((r) => (
							<li key={r.id} className={cn("group flex items-center gap-3 px-4 py-3", t.isDark ? "hover:bg-gray-700/40" : "hover:bg-gray-50")}>
								<button onClick={() => navigate(r.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
									<span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", t.isDark ? "bg-gray-700 text-amber-300" : "bg-amber-50 text-amber-700")}>
										<FileText size={17} />
									</span>
									<span className="min-w-0">
										<span className={cn("flex items-center gap-1.5 text-sm font-medium", t.text)}>
											<span className="truncate">{r.name}</span>
											{r.isPinned && <Pin size={12} className="shrink-0 text-amber-500" />}
										</span>
										<span className={cn("block text-xs truncate", t.textSecondary)}>
											{SOURCE_LABELS[r.config.dataset] ?? "Report"} · {presetLabel(r.config.dateRange)}
											{r.description ? ` · ${r.description}` : ""}
										</span>
									</span>
								</button>
								<span className={cn("hidden md:flex items-center gap-1.5 text-xs w-44 shrink-0", t.textSecondary)}>
									{r.visibility === "team" ? <Users size={13} /> : <Lock size={13} />}
									<span className="truncate">
										{r.visibility === "team" ? (r.isOwner ? "Shared by you" : `Shared by ${r.createdByName ?? "a teammate"}`) : "Only you"}
									</span>
								</span>
								<span className={cn("hidden sm:block text-xs w-28 shrink-0 text-right", t.textTertiary)}>
									{formatDistanceToNowStrict(new Date(r.lastRunAt ?? r.updatedAt), { addSuffix: true })}
								</span>
								<span className="flex items-center gap-0.5 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
									{canManage(r) && (
										<>
											<button
												onClick={() => pinMutation.mutate(r)}
												className={cn("p-2 rounded-lg", t.isDark ? "hover:bg-gray-700" : "hover:bg-gray-100")}
												aria-label={r.isPinned ? `Unpin ${r.name}` : `Pin ${r.name}`}
												title={r.isPinned ? "Unpin" : "Pin to the top"}
											>
												{r.isPinned ? <PinSlash size={15} /> : <Pin size={15} />}
											</button>
											<button
												onClick={() => setToDelete(r)}
												className={cn("p-2 rounded-lg text-rose-500", t.isDark ? "hover:bg-gray-700" : "hover:bg-rose-50")}
												aria-label={`Delete ${r.name}`}
												title="Delete"
											>
												<Trash2 size={15} />
											</button>
										</>
									)}
									<ChevronRight size={16} className={t.textTertiary} />
								</span>
							</li>
						))}
					</ul>
				)}
			</section>

			{/* Templates */}
			<section aria-labelledby="templates-heading" className="space-y-3">
				<div>
					<h2 id="templates-heading" className={cn("text-base font-semibold", t.text)}>Start from a template</h2>
					<p className={cn("text-sm", t.textSecondary)}>Every template can be changed: add numbers, group differently or filter.</p>
				</div>
				<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
					{templates.map((tpl) => {
						const Icon = TEMPLATE_ICONS[tpl.icon];
						return (
							<button
								key={tpl.key}
								onClick={() => navigate(`new?template=${tpl.key}`)}
								className={cn(
									"group flex items-start gap-3 rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md",
									card,
									t.isDark ? "hover:border-gray-500" : "hover:border-gray-300",
								)}
							>
								<span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", t.isDark ? "bg-gray-700 text-amber-300" : "bg-amber-50 text-amber-700")}>
									<Icon size={19} />
								</span>
								<span className="min-w-0">
									<span className={cn("block text-sm font-semibold", t.text)}>{tpl.name}</span>
									<span className={cn("block text-sm mt-0.5", t.textSecondary)}>{tpl.description}</span>
									<span className={cn("block text-xs mt-2", t.textTertiary)}>
										{SOURCE_LABELS[tpl.config.dataset]} · {presetLabel(tpl.config.dateRange)}
									</span>
								</span>
							</button>
						);
					})}
				</div>
			</section>

			<Modal open={!!toDelete} onClose={() => setToDelete(null)} title="Delete this report?" maxWidth="sm">
				<p className={cn("text-sm", t.textSecondary)}>
					"{toDelete?.name}" will be removed{toDelete?.visibility === "team" ? " for everyone in your team" : ""}. Your sales data isn't affected.
				</p>
				<div className="flex justify-end gap-2 mt-5">
					<Button variant="secondary" onClick={() => setToDelete(null)}>Keep it</Button>
					<Button variant="danger" loading={deleteMutation.isPending} onClick={() => toDelete && deleteMutation.mutate(toDelete)}>
						Delete
					</Button>
				</div>
			</Modal>
		</div>
	);
}

/** /app/reports → the library; /app/reports/new and /app/reports/:id → the builder */
export default function ReportsPage() {
	return (
		<Routes>
			<Route index element={<ReportsLibrary />} />
			<Route path=":reportId" element={<ReportBuilder />} />
		</Routes>
	);
}
