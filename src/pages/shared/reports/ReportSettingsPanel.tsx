import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Search, X } from "../../../components/icons";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import { apiService } from "../../../services/api";
import type { CatalogDataset, CatalogOption, ReportCatalog, ReportConfig } from "../../../types/reports";
import { DATE_PRESETS } from "./reportConfig";

const MAX_MEASURES = 8;

// ─── Small building blocks ──────────────────────────────────────────────

function Section({ title, hint, children, action }: { title: string; hint?: string; children: React.ReactNode; action?: React.ReactNode }) {
	const t = useThemeClasses();
	return (
		<section className={cn("px-5 py-4 border-b", t.border)}>
			<div className="flex items-baseline justify-between gap-2 mb-2.5">
				<h3 className={cn("text-[13px] font-semibold", t.text)}>{title}</h3>
				{action}
			</div>
			{hint && <p className={cn("text-xs -mt-1.5 mb-2.5", t.textTertiary)}>{hint}</p>}
			{children}
		</section>
	);
}

function CheckRow({
	checked, label, description, disabled, onChange,
}: { checked: boolean; label: string; description?: string; disabled?: boolean; onChange: () => void }) {
	const t = useThemeClasses();
	return (
		<button
			type="button"
			role="checkbox"
			aria-checked={checked}
			disabled={disabled}
			onClick={onChange}
			className={cn(
				"w-full flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors disabled:opacity-40 disabled:cursor-not-allowed",
				t.isDark ? "hover:bg-gray-700/60" : "hover:bg-gray-50",
			)}
		>
			<span
				className={cn(
					"mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
					checked ? "bg-amber-400 border-amber-400 text-gray-900" : t.isDark ? "border-gray-500" : "border-gray-300 bg-white",
				)}
			>
				{checked && <Check size={11} />}
			</span>
			<span className="min-w-0">
				<span className={cn("block text-sm leading-tight", t.text)}>{label}</span>
				{description && <span className={cn("block text-xs mt-0.5", t.textTertiary)}>{description}</span>}
			</span>
		</button>
	);
}

const selectClass = (dark: boolean) =>
	cn(
		"w-full h-9 rounded-lg border px-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400",
		dark ? "bg-gray-900 border-gray-600 text-gray-100" : "bg-white border-gray-300 text-gray-900",
	);

/** A dropdown of checkboxes with search, for filter values */
function MultiSelect({
	label, options, selected, loading, onChange,
}: { label: string; options: CatalogOption[]; selected: string[]; loading?: boolean; onChange: (values: string[]) => void }) {
	const t = useThemeClasses();
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (!open) return;
		const close = (e: MouseEvent) => {
			if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
		};
		const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
		document.addEventListener("mousedown", close);
		document.addEventListener("keydown", esc);
		return () => {
			document.removeEventListener("mousedown", close);
			document.removeEventListener("keydown", esc);
		};
	}, [open]);

	const visible = options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()));
	const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;
	const summary =
		selected.length === 0 ? "Any" : selected.length <= 2 ? selected.map(labelOf).join(", ") : `${labelOf(selected[0])} and ${selected.length - 1} more`;

	return (
		<div ref={ref} className="relative">
			<div className={cn("text-xs mb-1", t.textSecondary)}>{label}</div>
			<button
				type="button"
				onClick={() => setOpen((v) => !v)}
				aria-expanded={open}
				className={cn(selectClass(t.isDark), "flex items-center justify-between gap-2 text-left")}
			>
				<span className={cn("truncate", selected.length === 0 && t.textTertiary)}>{summary}</span>
				<span className="flex items-center gap-1 shrink-0">
					{selected.length > 0 && (
						<span
							role="button"
							aria-label={`Clear ${label}`}
							onClick={(e) => {
								e.stopPropagation();
								onChange([]);
							}}
							className={cn("rounded p-0.5", t.isDark ? "hover:bg-gray-700" : "hover:bg-gray-100")}
						>
							<X size={12} />
						</span>
					)}
					<ChevronDown size={14} className={t.textTertiary} />
				</span>
			</button>
			{open && (
				<div
					className={cn(
						"absolute z-30 mt-1 w-full min-w-[240px] rounded-xl border shadow-xl",
						t.isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200",
					)}
				>
					{options.length > 8 && (
						<div className={cn("p-2 border-b", t.border)}>
							<div className="relative">
								<Search size={14} className={cn("absolute left-2.5 top-1/2 -translate-y-1/2", t.textTertiary)} />
								<input
									autoFocus
									value={query}
									onChange={(e) => setQuery(e.target.value)}
									placeholder="Search"
									className={cn("w-full h-8 pl-8 pr-2 rounded-lg text-sm border focus:outline-none focus:ring-2 focus:ring-amber-400", t.input)}
								/>
							</div>
						</div>
					)}
					<div className="max-h-64 overflow-y-auto p-1">
						{loading ? (
							<p className={cn("px-3 py-4 text-sm text-center", t.textTertiary)}>Loading choices…</p>
						) : visible.length === 0 ? (
							<p className={cn("px-3 py-4 text-sm text-center", t.textTertiary)}>Nothing to choose from yet</p>
						) : (
							visible.map((o) => (
								<CheckRow
									key={o.value}
									checked={selected.includes(o.value)}
									label={o.label}
									onChange={() =>
										onChange(selected.includes(o.value) ? selected.filter((v) => v !== o.value) : [...selected, o.value])
									}
								/>
							))
						)}
					</div>
				</div>
			)}
		</div>
	);
}

/** A filter whose choices come from the shop's own data (customers, products…) */
function DataFilter({
	dataset, filter, branchIds, selected, onChange,
}: {
	dataset: string;
	filter: CatalogDataset["filters"][number];
	branchIds: string[];
	selected: string[];
	onChange: (values: string[]) => void;
}) {
	const [wanted, setWanted] = useState(false);
	const { data, isLoading } = useQuery({
		queryKey: ["reportFilterOptions", dataset, filter.key, branchIds],
		queryFn: () => apiService.getReportFilterOptions(dataset, filter.key, branchIds),
		enabled: !filter.options && (wanted || selected.length > 0),
		staleTime: 5 * 60_000,
	});
	return (
		<div onMouseDownCapture={() => setWanted(true)} onFocusCapture={() => setWanted(true)}>
			<MultiSelect
				label={filter.label}
				options={filter.options ?? data ?? selected.map((v) => ({ value: v, label: v }))}
				selected={selected}
				loading={!filter.options && isLoading && wanted}
				onChange={onChange}
			/>
		</div>
	);
}

// ─── Panel ──────────────────────────────────────────────────────────────

interface Props {
	catalog: ReportCatalog;
	config: ReportConfig;
	onChange: (config: ReportConfig) => void;
}

export default function ReportSettingsPanel({ catalog, config, onChange }: Props) {
	const t = useThemeClasses();
	const dataset = catalog.datasets.find((d) => d.key === config.dataset) ?? catalog.datasets[0];
	const update = (patch: Partial<ReportConfig>) => onChange({ ...config, ...patch });

	const activeFilters = config.filters.filter((f) => f.values.length > 0).length;
	const groupOptions = useMemo(() => dataset.dimensions, [dataset]);

	/** Switching source keeps whatever still makes sense and fills in sensible defaults */
	const switchDataset = (key: string) => {
		const next = catalog.datasets.find((d) => d.key === key);
		if (!next || next.key === config.dataset) return;
		const measures = config.measures.filter((m) => next.measures.some((x) => x.key === m));
		const dimensions = config.dimensions.filter((d) => next.dimensions.some((x) => x.key === d));
		onChange({
			...config,
			dataset: key,
			measures: measures.length ? measures : next.measures.slice(0, 2).map((m) => m.key),
			dimensions: dimensions.length || config.dimensions.length === 0 ? dimensions : [next.dimensions[0].key],
			filters: config.filters.filter((f) => next.filters.some((x) => x.key === f.field)),
			sort: null,
		});
	};

	const setGroup = (index: 0 | 1, key: string) => {
		const dims = [...config.dimensions];
		if (!key) dims.splice(index, index === 0 ? 2 : 1);
		else dims[index] = key;
		const clean = dims.filter((d, i) => d && dims.indexOf(d) === i);
		update({ dimensions: clean, sort: config.sort && [...clean, ...config.measures].includes(config.sort.key) ? config.sort : null });
	};

	const setFilter = (field: string, values: string[]) => {
		const rest = config.filters.filter((f) => f.field !== field);
		update({ filters: values.length ? [...rest, { field, values }] : rest });
	};

	const toggleMeasure = (key: string) => {
		const on = config.measures.includes(key);
		if (on && config.measures.length === 1) return; // keep at least one
		const measures = on ? config.measures.filter((m) => m !== key) : [...config.measures, key];
		update({ measures, sort: on && config.sort?.key === key ? null : config.sort });
	};

	const allBranches = config.branchIds.length === 0;

	return (
		<div className="pb-6">
			<Section title="Report on">
				<div className="space-y-1.5" role="radiogroup" aria-label="Report on">
					{catalog.datasets.map((d) => {
						const on = d.key === dataset.key;
						return (
							<button
								key={d.key}
								type="button"
								role="radio"
								aria-checked={on}
								onClick={() => switchDataset(d.key)}
								className={cn(
									"w-full text-left rounded-xl border px-3 py-2.5 transition-colors",
									on
										? t.isDark ? "border-amber-400 bg-amber-400/10" : "border-amber-400 bg-amber-50"
										: t.isDark ? "border-gray-700 hover:border-gray-500" : "border-gray-200 hover:border-gray-300",
								)}
							>
								<span className={cn("block text-sm font-medium", t.text)}>{d.label}</span>
								<span className={cn("block text-xs mt-0.5", t.textSecondary)}>{d.description}</span>
							</button>
						);
					})}
				</div>
			</Section>

			<Section title="Period">
				<select
					aria-label="Period"
					value={config.dateRange.preset}
					onChange={(e) => {
						const preset = e.target.value as ReportConfig["dateRange"]["preset"];
						update({ dateRange: preset === "custom" ? { preset, from: config.dateRange.from, to: config.dateRange.to } : { preset } });
					}}
					className={selectClass(t.isDark)}
				>
					{DATE_PRESETS.map((p) => (
						<option key={p.key} value={p.key}>{p.label}</option>
					))}
					<option value="custom">Custom dates…</option>
				</select>
				{config.dateRange.preset === "custom" && (
					<div className="grid grid-cols-2 gap-2 mt-2">
						<label className="block">
							<span className={cn("text-xs", t.textSecondary)}>From</span>
							<input
								type="date"
								value={config.dateRange.from ?? ""}
								max={config.dateRange.to}
								onChange={(e) => update({ dateRange: { ...config.dateRange, from: e.target.value } })}
								className={cn(selectClass(t.isDark), "mt-1")}
							/>
						</label>
						<label className="block">
							<span className={cn("text-xs", t.textSecondary)}>To</span>
							<input
								type="date"
								value={config.dateRange.to ?? ""}
								min={config.dateRange.from}
								onChange={(e) => update({ dateRange: { ...config.dateRange, to: e.target.value } })}
								className={cn(selectClass(t.isDark), "mt-1")}
							/>
						</label>
					</div>
				)}
				<div className="mt-2 -mx-2">
					<CheckRow
						checked={config.compare}
						label="Compare with the previous period"
						onChange={() => update({ compare: !config.compare })}
					/>
				</div>
			</Section>

			{catalog.branches.length > 1 && (
				<Section title="Branches">
					<div className="-mx-2">
						<CheckRow checked={allBranches} label="All branches" onChange={() => update({ branchIds: [] })} />
						{catalog.branches.map((b) => {
							const checked = allBranches || config.branchIds.includes(b.id);
							return (
								<CheckRow
									key={b.id}
									checked={checked}
									label={b.name}
									onChange={() => {
										const current = allBranches ? catalog.branches.map((x) => x.id) : config.branchIds;
										let next = checked ? current.filter((id) => id !== b.id) : [...current, b.id];
										if (next.length === 0) return;
										if (next.length === catalog.branches.length) next = [];
										update({ branchIds: next });
									}}
								/>
							);
						})}
					</div>
				</Section>
			)}

			<Section title="Numbers to show" hint={`Pick up to ${MAX_MEASURES}. The first one is charted.`}>
				<div className="-mx-2">
					{dataset.measures.map((m) => {
						const on = config.measures.includes(m.key);
						return (
							<CheckRow
								key={m.key}
								checked={on}
								label={m.label}
								description={m.description}
								disabled={!on && config.measures.length >= MAX_MEASURES}
								onChange={() => toggleMeasure(m.key)}
							/>
						);
					})}
				</div>
			</Section>

			<Section title="Group by" hint="Split the numbers into rows">
				<div className="space-y-2">
					<select
						aria-label="Group by"
						value={config.dimensions[0] ?? ""}
						onChange={(e) => setGroup(0, e.target.value)}
						className={selectClass(t.isDark)}
					>
						<option value="">Nothing (totals only)</option>
						{groupOptions.map((d) => (
							<option key={d.key} value={d.key}>{d.label}</option>
						))}
					</select>
					{config.dimensions[0] && (
						<select
							aria-label="Then by"
							value={config.dimensions[1] ?? ""}
							onChange={(e) => setGroup(1, e.target.value)}
							className={selectClass(t.isDark)}
						>
							<option value="">Then by… (optional)</option>
							{groupOptions
								.filter((d) => d.key !== config.dimensions[0])
								.map((d) => (
									<option key={d.key} value={d.key}>{d.label}</option>
								))}
						</select>
					)}
				</div>
			</Section>

			<Section
				title="Filters"
				hint="Only count records that match"
				action={
					activeFilters > 0 ? (
						<button type="button" onClick={() => update({ filters: [] })} className="text-xs font-medium text-amber-600 hover:underline">
							Clear all
						</button>
					) : undefined
				}
			>
				<div className="space-y-3">
					{dataset.filters.map((f) => (
						<DataFilter
							key={`${dataset.key}-${f.key}`}
							dataset={dataset.key}
							filter={f}
							branchIds={config.branchIds}
							selected={config.filters.find((x) => x.field === f.key)?.values ?? []}
							onChange={(values) => setFilter(f.key, values)}
						/>
					))}
				</div>
			</Section>
		</div>
	);
}
