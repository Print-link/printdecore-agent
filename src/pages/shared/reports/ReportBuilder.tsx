import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowLeft,
	Download,
	FileText,
	Mail,
	MoreHorizontal,
	Save,
	Settings,
	Spreadsheet,
	Users,
	Lock,
	X,
	Copy,
} from "../../../components/icons";
import { Button, Modal, Input, EmptyState } from "../../../components/ui";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import { apiService } from "../../../services/api";
import { useToast } from "../../../contexts/ToastContext";
import { usePermissions, PERMISSIONS } from "../../../hooks/usePermissions";
import { useAuthStore } from "../../../stores/authStore";
import { usePlanFeature } from "../../../hooks/usePlanFeature";
import type { ReportConfig, SavedReport } from "../../../types/reports";
import ReportSettingsPanel from "./ReportSettingsPanel";
import { KpiGrid, ReportChartCard, ReportTable } from "./ReportResults";
import { BLANK_CONFIG, REPORT_TEMPLATES, errorMessage, formatDay, presetLabel, sameConfig, toQuery } from "./reportConfig";
import { downloadCsv, downloadPdf } from "./reportExport";

const BASE = "/app/reports";

function useDebounced<T>(value: T, ms: number): T {
	const [v, setV] = useState(value);
	useEffect(() => {
		const id = setTimeout(() => setV(value), ms);
		return () => clearTimeout(id);
	}, [value, ms]);
	return v;
}

/** Small menu that closes when you click elsewhere */
function Menu({ label, icon: Icon, children, align = "right" }: { label: string; icon: typeof Download; children: (close: () => void) => React.ReactNode; align?: "left" | "right" }) {
	const t = useThemeClasses();
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!open) return;
		const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
		const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
		document.addEventListener("mousedown", close);
		document.addEventListener("keydown", esc);
		return () => {
			document.removeEventListener("mousedown", close);
			document.removeEventListener("keydown", esc);
		};
	}, [open]);
	return (
		<div ref={ref} className="relative">
			<Button variant="secondary" icon={Icon} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu">
				<span className="hidden sm:inline">{label}</span>
			</Button>
			{open && (
				<div
					role="menu"
					className={cn(
						"absolute z-40 mt-1.5 w-56 rounded-xl border p-1 shadow-xl",
						align === "right" ? "right-0" : "left-0",
						t.isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200",
					)}
				>
					{children(() => setOpen(false))}
				</div>
			)}
		</div>
	);
}

function MenuItem({ icon: Icon, label, hint, onClick }: { icon: typeof Download; label: string; hint?: string; onClick: () => void }) {
	const t = useThemeClasses();
	return (
		<button
			role="menuitem"
			onClick={onClick}
			className={cn("w-full flex items-start gap-2.5 rounded-lg px-3 py-2 text-left", t.isDark ? "hover:bg-gray-700" : "hover:bg-gray-50")}
		>
			<Icon size={16} className={cn("mt-0.5 shrink-0", t.textSecondary)} />
			<span>
				<span className={cn("block text-sm", t.text)}>{label}</span>
				{hint && <span className={cn("block text-xs", t.textTertiary)}>{hint}</span>}
			</span>
		</button>
	);
}

export default function ReportBuilder() {
	const t = useThemeClasses();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { reportId = "new" } = useParams();
	const [search] = useSearchParams();
	const { success, error: showError } = useToast();
	const { hasPermission, isManager } = usePermissions();
	const userEmail = useAuthStore((s) => s.user?.email) || "";
	const canExport = hasPermission(PERMISSIONS.REPORTS_EXPORT);
	// Downloads and emailed reports come with Pro and up
	const { allowed: planHasExport } = usePlanFeature("hasAnalyticsExport");
	const isOwner = useAuthStore((s) => s.user?.role === "manager");
	const isNew = reportId === "new";

	const catalogQuery = useQuery({ queryKey: ["reportCatalog"], queryFn: apiService.getReportCatalog, staleTime: 10 * 60_000 });
	const savedQuery = useQuery({
		queryKey: ["savedReport", reportId],
		queryFn: () => apiService.getSavedReport(reportId),
		enabled: !isNew,
	});

	// ─── Report being edited ──────────────────────────────────────────
	const [config, setConfig] = useState<ReportConfig | null>(null);
	const [name, setName] = useState("");
	const [baseline, setBaseline] = useState<{ config: ReportConfig; name: string } | null>(null);
	const [showSettings, setShowSettings] = useState(false);
	const [saveMode, setSaveMode] = useState<null | "new" | "copy">(null);
	const [showEmail, setShowEmail] = useState(false);
	const [confirmLeave, setConfirmLeave] = useState(false);
	const chartRef = useRef<HTMLDivElement>(null);

	const saved: SavedReport | undefined = savedQuery.data;
	const canEditSaved = !!saved && (saved.isOwner || isManager);

	// Load a saved report, a template or a blank report
	useEffect(() => {
		if (isNew) {
			const template = REPORT_TEMPLATES.find((x) => x.key === search.get("template"));
			const c = structuredClone(template?.config ?? BLANK_CONFIG);
			setConfig(c);
			setName(template?.name ?? "Untitled report");
			setBaseline(null);
		} else if (saved) {
			setConfig(structuredClone(saved.config));
			setName(saved.name);
			setBaseline({ config: structuredClone(saved.config), name: saved.name });
		}
	}, [isNew, saved, search]);

	// Record when a saved report is opened, so the library can sort by it
	useEffect(() => {
		if (saved?.id) apiService.updateSavedReport(saved.id, { markRun: true }).catch(() => {});
	}, [saved?.id]);

	const dirty = isNew ? true : !!baseline && !!config && (!sameConfig(baseline.config, config) || baseline.name !== name);

	// ─── Results, refreshed as settings change ────────────────────────
	const debounced = useDebounced(config, 350);
	const request = useMemo(() => (debounced ? toQuery(debounced) : null), [debounced]);
	const resultQuery = useQuery({
		queryKey: ["reportResult", request],
		queryFn: ({ signal }) => apiService.runReport(request!, signal),
		enabled: !!request && !!catalogQuery.data,
		placeholderData: keepPreviousData,
		staleTime: 60_000,
		retry: false,
	});
	const result = resultQuery.data;
	const updating = resultQuery.isFetching;

	// ─── Saving ───────────────────────────────────────────────────────
	const createMutation = useMutation({
		mutationFn: apiService.createSavedReport,
		onSuccess: (report) => {
			queryClient.invalidateQueries({ queryKey: ["savedReports"] });
			queryClient.setQueryData(["savedReport", report.id], report);
			setBaseline({ config: structuredClone(report.config), name: report.name });
			setSaveMode(null);
			success(`"${report.name}" is saved in your reports.`, "Report saved");
			navigate(`${BASE}/${report.id}`, { replace: true });
		},
		onError: (err) => showError(errorMessage(err), "Couldn't save the report"),
	});

	const updateMutation = useMutation({
		mutationFn: (body: Parameters<typeof apiService.updateSavedReport>[1]) => apiService.updateSavedReport(saved!.id, body),
		onSuccess: (report) => {
			queryClient.invalidateQueries({ queryKey: ["savedReports"] });
			queryClient.setQueryData(["savedReport", report.id], report);
			setBaseline({ config: structuredClone(report.config), name: report.name });
			success("Your changes are saved.", "Report saved");
		},
		onError: (err) => showError(errorMessage(err), "Couldn't save the report"),
	});

	const save = () => {
		if (!config) return;
		if (saved && canEditSaved) updateMutation.mutate({ config, name: name.trim() || saved.name });
		else setSaveMode("new");
	};

	const goBack = () => (dirty && !isNew ? setConfirmLeave(true) : navigate(BASE));

	// ─── States ───────────────────────────────────────────────────────
	if (catalogQuery.isError || savedQuery.isError) {
		return (
			<EmptyState
				icon={FileText}
				title={savedQuery.isError ? "This report isn't available" : "Reports couldn't load"}
				description={errorMessage(savedQuery.error ?? catalogQuery.error)}
				action={<Button onClick={() => navigate(BASE)}>Back to reports</Button>}
			/>
		);
	}

	const catalog = catalogQuery.data;
	if (!catalog || !config) {
		return (
			<div className="space-y-4 animate-pulse">
				<div className={cn("h-10 w-72 rounded-lg", t.isDark ? "bg-gray-800" : "bg-gray-200")} />
				<div className="grid lg:grid-cols-[320px_1fr] gap-6">
					<div className={cn("h-[520px] rounded-2xl", t.isDark ? "bg-gray-800" : "bg-gray-100")} />
					<div className={cn("h-[520px] rounded-2xl", t.isDark ? "bg-gray-800" : "bg-gray-100")} />
				</div>
			</div>
		);
	}

	const branchNames = result?.branches.map((b) => b.name).join(", ");
	const hasGroups = config.dimensions.length > 0;

	return (
		<div className="space-y-5">
			{/* Title bar */}
			<div className="flex flex-wrap items-center gap-3">
				<button
					onClick={goBack}
					aria-label="Back to reports"
					className={cn("flex h-9 w-9 items-center justify-center rounded-lg", t.isDark ? "hover:bg-gray-800 text-gray-300" : "hover:bg-gray-100 text-gray-600")}
				>
					<ArrowLeft size={18} />
				</button>
				<div className="min-w-0 flex-1 basis-[calc(100%-3rem)] sm:basis-auto">
					<input
						value={name}
						onChange={(e) => setName(e.target.value)}
						aria-label="Report name"
						maxLength={120}
						className={cn(
							"w-full max-w-xl bg-transparent border-0 shadow-none text-xl font-semibold tracking-tight rounded-md px-1 -mx-1 hover:bg-black/[0.03] dark:hover:bg-white/5 focus:outline-none focus:ring-2 focus:ring-amber-400",
							t.text,
						)}
					/>
					<p className={cn("text-xs mt-0.5 flex items-center gap-1.5", t.textSecondary)}>
						{saved ? (
							<>
								{saved.visibility === "team" ? <Users size={12} /> : <Lock size={12} />}
								{saved.visibility === "team" ? "Shared with your team" : "Only you can see this"}
								{!saved.isOwner && saved.createdByName && ` · made by ${saved.createdByName}`}
								{dirty && <span className="text-amber-600 font-medium"> · Unsaved changes</span>}
							</>
						) : (
							"Not saved yet"
						)}
					</p>
				</div>
				<div className="flex w-full sm:w-auto items-center justify-end gap-2">
					<Button variant="secondary" icon={Settings} className="lg:hidden mr-auto sm:mr-0" onClick={() => setShowSettings(true)}>
						Edit
					</Button>
					{canExport && (
						<Menu label="Export" icon={Download}>
							{(close) => !planHasExport ? (
								<MenuItem
									icon={Download}
									label="Exports come with Pro"
									hint={isOwner ? "See plans in Billing" : "Ask the shop owner to upgrade"}
									onClick={() => {
										close();
										if (isOwner) navigate("/app/settings/billing");
									}}
								/>
							) : (
								<>
									<MenuItem
										icon={Spreadsheet}
										label="Download CSV"
										hint="Opens in Excel or Google Sheets"
										onClick={() => {
											close();
											if (result) downloadCsv(name, result);
										}}
									/>
									<MenuItem
										icon={FileText}
										label="Download PDF"
										hint="Chart, totals and table"
										onClick={() => {
											close();
											if (result) downloadPdf(name, result, chartRef.current).catch(() => showError("The PDF couldn't be made.", "Download failed"));
										}}
									/>
									<MenuItem
										icon={Mail}
										label="Email report…"
										hint="Summary plus the full data as CSV"
										onClick={() => {
											close();
											setShowEmail(true);
										}}
									/>
								</>
							)}
						</Menu>
					)}
					{saved && (
						<Menu label="More" icon={MoreHorizontal}>
							{(close) => (
								<MenuItem
									icon={Copy}
									label="Save as a copy"
									onClick={() => {
										close();
										setSaveMode("copy");
									}}
								/>
							)}
						</Menu>
					)}
					<Button
						icon={Save}
						onClick={save}
						loading={updateMutation.isPending}
						disabled={!!saved && canEditSaved && !dirty}
					>
						{saved && canEditSaved ? (dirty ? "Save changes" : "Saved") : "Save report"}
					</Button>
				</div>
			</div>

			<div className="grid lg:grid-cols-[320px_minmax(0,1fr)] gap-6 items-start">
				{/* Settings: a column on desktop, a sheet on phones */}
				<aside
					className={cn(
						"lg:sticky lg:top-4 lg:block lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto rounded-2xl border",
						t.isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200",
						showSettings ? "fixed inset-0 z-50 overflow-y-auto rounded-none lg:relative lg:inset-auto lg:z-auto lg:rounded-2xl" : "hidden",
					)}
					aria-label="Report settings"
				>
					<div className={cn("sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 border-b", t.isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200")}>
						<h2 className={cn("text-sm font-semibold", t.text)}>Build your report</h2>
						<button onClick={() => setShowSettings(false)} className="lg:hidden p-1" aria-label="Close settings">
							<X size={18} />
						</button>
					</div>
					<ReportSettingsPanel catalog={catalog} config={config} onChange={setConfig} />
					{showSettings && (
						<div className={cn("sticky bottom-0 p-4 border-t lg:hidden", t.isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200")}>
							<Button className="w-full" onClick={() => setShowSettings(false)}>Show results</Button>
						</div>
					)}
				</aside>

				{/* Results */}
				<div className="space-y-4 min-w-0">
					<div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm", t.textSecondary)}>
						<span className={cn("font-medium", t.text)}>{presetLabel(config.dateRange)}</span>
						{result && (
							<span>
								{formatDay(result.period.from)} – {formatDay(result.period.to)}
								{result.previousPeriod && ` · vs ${formatDay(result.previousPeriod.from)} – ${formatDay(result.previousPeriod.to)}`}
							</span>
						)}
						{branchNames && catalog.branches.length > 1 && <span>· {branchNames}</span>}
						<span className={cn("ml-auto inline-flex items-center gap-1.5 text-xs transition-opacity", updating ? "opacity-100" : "opacity-0")} aria-live="polite">
							<span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
							Updating
						</span>
					</div>

					{resultQuery.isError && !result ? (
						<div className={cn("rounded-2xl border p-8", t.isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200")}>
							<EmptyState
								icon={FileText}
								title="This report couldn't run"
								description={errorMessage(resultQuery.error)}
								action={<Button onClick={() => resultQuery.refetch()}>Try again</Button>}
							/>
						</div>
					) : !result ? (
						<div className="space-y-4 animate-pulse">
							<div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
								{[0, 1, 2, 3].map((i) => (
									<div key={i} className={cn("h-24 rounded-2xl", t.isDark ? "bg-gray-800" : "bg-gray-100")} />
								))}
							</div>
							<div className={cn("h-80 rounded-2xl", t.isDark ? "bg-gray-800" : "bg-gray-100")} />
						</div>
					) : (
						<div className={cn("space-y-4 transition-opacity", updating && "opacity-70")}>
							{resultQuery.isError && (
								<p className="text-sm text-rose-600">{errorMessage(resultQuery.error)} Showing the last results.</p>
							)}
							<KpiGrid result={result} />
							{hasGroups && result.rows.length > 0 && (
								<ReportChartCard
									ref={chartRef}
									key={result.columns.map((c) => c.key).join()}
									result={result}
									chart={config.chart}
									onChartChange={(chart) => setConfig({ ...config, chart })}
								/>
							)}
							{hasGroups ? (
								<ReportTable result={result} sort={config.sort} onSort={(sort) => setConfig({ ...config, sort })} />
							) : (
								<p className={cn("text-sm", t.textSecondary)}>
									Choose something under <strong>Group by</strong> to split these totals into rows and a chart.
								</p>
							)}
						</div>
					)}
				</div>
			</div>

			<SaveReportModal
				open={saveMode !== null}
				defaultName={saveMode === "copy" ? `${name} (copy)` : name}
				saving={createMutation.isPending}
				onClose={() => setSaveMode(null)}
				onSave={(details) => createMutation.mutate({ ...details, config })}
			/>

			{result && (
				<EmailReportModal
					open={showEmail}
					onClose={() => setShowEmail(false)}
					defaultRecipient={userEmail}
					onSend={async (recipients) => {
						const message = await apiService.emailReport({ name, query: toQuery(config), recipients });
						success(message, "Report sent");
						setShowEmail(false);
					}}
				/>
			)}

			<Modal open={confirmLeave} onClose={() => setConfirmLeave(false)} title="Leave without saving?" maxWidth="sm">
				<p className={cn("text-sm", t.textSecondary)}>Your changes to this report haven't been saved.</p>
				<div className="flex justify-end gap-2 mt-5">
					<Button variant="secondary" onClick={() => navigate(BASE)}>Leave</Button>
					<Button
						onClick={() => {
							setConfirmLeave(false);
							save();
						}}
					>
						Save changes
					</Button>
				</div>
			</Modal>

			{!result && <Link to={BASE} className="sr-only">Back to reports</Link>}
		</div>
	);
}

// ─── Modals ─────────────────────────────────────────────────────────────

function SaveReportModal({
	open, defaultName, saving, onClose, onSave,
}: {
	open: boolean;
	defaultName: string;
	saving: boolean;
	onClose: () => void;
	onSave: (details: { name: string; description: string | null; visibility: "private" | "team" }) => void;
}) {
	const t = useThemeClasses();
	const [name, setName] = useState(defaultName);
	const [description, setDescription] = useState("");
	const [visibility, setVisibility] = useState<"private" | "team">("private");
	useEffect(() => {
		if (open) {
			setName(defaultName);
			setDescription("");
		}
	}, [open, defaultName]);

	return (
		<Modal open={open} onClose={onClose} title="Save report" maxWidth="md">
			<form
				className="space-y-4"
				onSubmit={(e) => {
					e.preventDefault();
					if (name.trim()) onSave({ name: name.trim(), description: description.trim() || null, visibility });
				}}
			>
				<Input label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus required />
				<Input label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} placeholder="What this report is for" />
				<fieldset>
					<legend className={cn("block text-sm font-medium mb-2", t.textSecondary)}>Who can see it</legend>
					<div className="grid grid-cols-2 gap-2">
						{([
							["private", "Only me", "Private to you", Lock],
							["team", "My team", "Everyone in your shop", Users],
						] as const).map(([value, title, hint, Icon]) => (
							<button
								key={value}
								type="button"
								role="radio"
								aria-checked={visibility === value}
								onClick={() => setVisibility(value)}
								className={cn(
									"flex items-start gap-2.5 rounded-xl border p-3 text-left",
									visibility === value
										? t.isDark ? "border-amber-400 bg-amber-400/10" : "border-amber-400 bg-amber-50"
										: t.isDark ? "border-gray-700" : "border-gray-200",
								)}
							>
								<Icon size={16} className="mt-0.5" />
								<span>
									<span className={cn("block text-sm font-medium", t.text)}>{title}</span>
									<span className={cn("block text-xs", t.textSecondary)}>{hint}</span>
								</span>
							</button>
						))}
					</div>
				</fieldset>
				<div className="flex justify-end gap-2 pt-1">
					<Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
					<Button type="submit" icon={Save} loading={saving}>Save report</Button>
				</div>
			</form>
		</Modal>
	);
}

function EmailReportModal({
	open, defaultRecipient, onClose, onSend,
}: { open: boolean; defaultRecipient: string; onClose: () => void; onSend: (recipients: string[]) => Promise<void> }) {
	const t = useThemeClasses();
	const [value, setValue] = useState(defaultRecipient);
	const [sending, setSending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	useEffect(() => {
		if (open) {
			setValue(defaultRecipient);
			setError(null);
		}
	}, [open, defaultRecipient]);

	return (
		<Modal open={open} onClose={onClose} title="Email this report" maxWidth="md">
			<form
				className="space-y-4"
				onSubmit={async (e) => {
					e.preventDefault();
					const recipients = value.split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
					if (recipients.length === 0) return setError("Add at least one email address");
					setSending(true);
					setError(null);
					try {
						await onSend(recipients);
					} catch (err) {
						setError(errorMessage(err));
					} finally {
						setSending(false);
					}
				}}
			>
				<p className={cn("text-sm", t.textSecondary)}>
					They'll get the headline numbers in the email and every row as a CSV file.
				</p>
				<Input
					label="Send to"
					value={value}
					onChange={(e) => setValue(e.target.value)}
					placeholder="name@example.com, another@example.com"
					error={error ?? undefined}
					autoFocus
				/>
				{error && <p className="text-sm text-rose-600 -mt-2">{error}</p>}
				<div className="flex justify-end gap-2">
					<Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
					<Button type="submit" icon={Mail} loading={sending}>Send</Button>
				</div>
			</form>
		</Modal>
	);
}
