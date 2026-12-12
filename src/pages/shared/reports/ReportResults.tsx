import { forwardRef, useMemo, useState } from "react";
import {
	Area,
	AreaChart,
	Bar,
	BarChart,
	CartesianGrid,
	Legend,
	Line,
	LineChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import { BarChart3, ChevronDown, ChevronUp, List, TrendingUp, Layers, AlertTriangle } from "../../../components/icons";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import type { ReportChart, ReportColumn, ReportConfig, ReportResult } from "../../../types/reports";
import { formatDay, formatValue, percentChange } from "./reportConfig";

// Brand-led series colours that stay distinct for colour-blind readers
const SERIES = ["#F59E0B", "#0EA5E9", "#10B981", "#8B5CF6", "#F43F5E", "#64748B"];

// ─── Headline numbers ───────────────────────────────────────────────────

export function KpiGrid({ result }: { result: ReportResult }) {
	const t = useThemeClasses();
	const measures = result.columns.filter((c) => c.kind === "measure");
	return (
		<div className={cn("grid gap-3", measures.length <= 2 ? "grid-cols-2" : measures.length === 3 ? "grid-cols-2 lg:grid-cols-3" : "grid-cols-2 lg:grid-cols-4")}>
			{measures.map((m) => {
				const now = result.totals[m.key] ?? 0;
				const before = result.previousTotals?.[m.key];
				const change = result.previousTotals ? percentChange(now, before) : null;
				const good = change === null || change === 0 ? null : (change > 0) === (m.higherIsBetter !== false);
				return (
					<div
						key={m.key}
						className={cn("rounded-2xl border p-4", t.isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200")}
						title={m.description}
					>
						<p className={cn("text-xs font-medium truncate", t.textSecondary)}>{m.label}</p>
						<p className={cn("mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight tabular-nums whitespace-nowrap overflow-hidden text-ellipsis", t.text)}>
							{formatValue(now, m.format, result.currency, { wholeAbove: 10_000 })}
						</p>
						{result.previousTotals && (
							<p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
								{change === null ? (
									<span className={t.textTertiary}>No data before</span>
								) : (
									<>
										<span
											className={cn(
												"inline-flex items-center rounded-md px-1.5 py-0.5 font-semibold tabular-nums",
												good === null
													? t.isDark ? "bg-gray-700 text-gray-300" : "bg-gray-100 text-gray-600"
													: good
														? t.isDark ? "bg-emerald-500/15 text-emerald-300" : "bg-emerald-50 text-emerald-700"
														: t.isDark ? "bg-rose-500/15 text-rose-300" : "bg-rose-50 text-rose-700",
											)}
										>
											{change > 0 ? "↑" : change < 0 ? "↓" : ""} {Math.abs(change).toFixed(1)}%
										</span>
										<span className={cn("truncate", t.textTertiary)}>
											from {formatValue(before, m.format, result.currency, { compact: true })}
										</span>
									</>
								)}
							</p>
						)}
					</div>
				);
			})}
		</div>
	);
}

// ─── Chart ──────────────────────────────────────────────────────────────

interface ChartProps {
	result: ReportResult;
	chart: ReportChart;
	onChartChange: (chart: ReportChart) => void;
}

/** Turns rows into chart points; a second grouping becomes one series per value */
function useChartData(result: ReportResult, measureKey: string) {
	return useMemo(() => {
		const dims = result.columns.filter((c) => c.kind === "dimension");
		const [x, split] = dims;
		if (!x) return { points: [], series: [] as string[], x };
		if (!split) {
			return {
				x,
				series: [measureKey],
				points: result.rows.map((r) => ({ __x: r[x.key], [measureKey]: Number(r[measureKey] ?? 0) })),
			};
		}
		// Keep the biggest few series so the chart stays readable
		const totals = new Map<string, number>();
		for (const r of result.rows) {
			const s = String(r[split.key] ?? "—");
			totals.set(s, (totals.get(s) ?? 0) + Number(r[measureKey] ?? 0));
		}
		const series = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, SERIES.length).map(([s]) => s);
		const byX = new Map<string, Record<string, unknown>>();
		for (const r of result.rows) {
			const key = String(r[x.key]);
			const s = String(r[split.key] ?? "—");
			if (!series.includes(s)) continue;
			const point = byX.get(key) ?? { __x: r[x.key] };
			point[s] = Number(r[measureKey] ?? 0);
			byX.set(key, point);
		}
		const points = [...byX.values()].map((p) => Object.fromEntries([["__x", p.__x], ...series.map((s) => [s, p[s] ?? 0])]));
		return { x, series, points };
	}, [result, measureKey]);
}

export const ReportChartCard = forwardRef<HTMLDivElement, ChartProps>(function ReportChartCard({ result, chart, onChartChange }, ref) {
	const t = useThemeClasses();
	const measures = result.columns.filter((c) => c.kind === "measure");
	const [measureKey, setMeasureKey] = useState(measures[0]?.key);
	const measure = measures.find((m) => m.key === measureKey) ?? measures[0];
	const { x, series, points } = useChartData(result, measure?.key);

	if (!x || !measure) return null;

	const axisColor = t.isDark ? "#9CA3AF" : "#6B7280";
	const gridColor = t.isDark ? "#374151" : "#EEF0F2";
	const tickX = (v: unknown) => formatValue(v, x.format, result.currency, { compact: true, grain: x.grain });
	const tickY = (v: unknown) => formatValue(v, measure.format, result.currency, { compact: true });
	const many = points.length > 14;
	const label = series.length > 1 ? (s: string) => s : () => measure.label;

	const common = {
		data: points,
		margin: { top: 8, right: 12, left: 4, bottom: many ? 24 : 4 },
	};
	const axes = (
		<>
			<CartesianGrid stroke={gridColor} vertical={false} />
			<XAxis
				dataKey="__x"
				tickFormatter={tickX}
				tick={{ fill: axisColor, fontSize: 11 }}
				axisLine={{ stroke: gridColor }}
				tickLine={false}
				interval="preserveStartEnd"
				minTickGap={12}
				angle={many && x.format !== "date" ? -30 : 0}
				textAnchor={many && x.format !== "date" ? "end" : "middle"}
				height={many && x.format !== "date" ? 56 : 28}
			/>
			<YAxis tickFormatter={tickY} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} width={64} />
			<Tooltip
				cursor={{ fill: t.isDark ? "rgba(255,255,255,0.04)" : "rgba(20,26,38,0.04)" }}
				contentStyle={{
					borderRadius: 12,
					border: `1px solid ${gridColor}`,
					background: t.isDark ? "#1F2937" : "#fff",
					fontSize: 12,
					boxShadow: "0 10px 30px -12px rgba(0,0,0,0.25)",
				}}
				labelFormatter={(v) => formatValue(v, x.format, result.currency, { grain: x.grain })}
				formatter={(v, name) => [formatValue(v, measure.format, result.currency), label(String(name))]}
			/>
			{series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} iconType="circle" iconSize={8} />}
		</>
	);

	const kinds: { key: ReportChart; label: string; icon: typeof BarChart3 }[] = [
		{ key: "bar", label: "Bars", icon: BarChart3 },
		{ key: "line", label: "Line", icon: TrendingUp },
		{ key: "area", label: "Area", icon: Layers },
		{ key: "table", label: "Table only", icon: List },
	];

	return (
		<div className={cn("rounded-2xl border", t.isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200")}>
			<div className={cn("flex flex-wrap items-center justify-between gap-3 px-4 pt-4", chart === "table" && "pb-4")}>
				<div className="flex items-center gap-2 min-w-0">
					{measures.length > 1 && chart !== "table" ? (
						<select
							aria-label="Number to chart"
							value={measure.key}
							onChange={(e) => setMeasureKey(e.target.value)}
							className={cn(
								"h-8 rounded-lg border px-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-400",
								t.isDark ? "bg-gray-900 border-gray-600 text-gray-100" : "bg-white border-gray-200 text-gray-900",
							)}
						>
							{measures.map((m) => (
								<option key={m.key} value={m.key}>{m.label}</option>
							))}
						</select>
					) : (
						<h3 className={cn("text-sm font-semibold", t.text)}>{chart === "table" ? "Chart hidden" : measure.label}</h3>
					)}
					{chart !== "table" && <span className={cn("text-sm truncate", t.textSecondary)}>by {x.label.toLowerCase()}</span>}
				</div>
				<div className={cn("inline-flex rounded-lg p-0.5", t.isDark ? "bg-gray-900" : "bg-gray-100")} role="radiogroup" aria-label="Chart type">
					{kinds.map((k) => (
						<button
							key={k.key}
							role="radio"
							aria-checked={chart === k.key}
							title={k.label}
							onClick={() => onChartChange(k.key)}
							className={cn(
								"inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors",
								chart === k.key
									? t.isDark ? "bg-gray-700 text-white shadow-sm" : "bg-white text-gray-900 shadow-sm"
									: t.textSecondary,
							)}
						>
							<k.icon size={14} />
							<span className="hidden sm:inline">{k.label}</span>
						</button>
					))}
				</div>
			</div>
			{chart !== "table" && (
				<div ref={ref} className="h-72 px-2 pb-3 pt-4">
					<ResponsiveContainer width="100%" height="100%">
						{chart === "line" ? (
							<LineChart {...common}>
								{axes}
								{series.map((s, i) => (
									<Line key={s} type="monotone" dataKey={s} name={s} stroke={SERIES[i]} strokeWidth={2.25} dot={points.length <= 31 ? { r: 2.5 } : false} activeDot={{ r: 4 }} isAnimationActive={false} />
								))}
							</LineChart>
						) : chart === "area" ? (
							<AreaChart {...common}>
								<defs>
									{series.map((s, i) => (
										<linearGradient key={s} id={`fill-${i}`} x1="0" y1="0" x2="0" y2="1">
											<stop offset="0%" stopColor={SERIES[i]} stopOpacity={0.28} />
											<stop offset="100%" stopColor={SERIES[i]} stopOpacity={0.02} />
										</linearGradient>
									))}
								</defs>
								{axes}
								{series.map((s, i) => (
									<Area key={s} type="monotone" dataKey={s} name={s} stroke={SERIES[i]} strokeWidth={2.25} fill={`url(#fill-${i})`} isAnimationActive={false} />
								))}
							</AreaChart>
						) : (
							<BarChart {...common}>
								{axes}
								{series.map((s, i) => (
									<Bar key={s} dataKey={s} name={s} fill={SERIES[i]} radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false} />
								))}
							</BarChart>
						)}
					</ResponsiveContainer>
				</div>
			)}
		</div>
	);
});

// ─── Table ──────────────────────────────────────────────────────────────

const PAGE_SIZE = 100;

export function ReportTable({
	result, sort, onSort,
}: { result: ReportResult; sort: ReportConfig["sort"]; onSort: (sort: ReportConfig["sort"]) => void }) {
	const t = useThemeClasses();
	const [shown, setShown] = useState(PAGE_SIZE);
	const hasGroups = result.columns.some((c) => c.kind === "dimension");
	const rows = result.rows.slice(0, shown);

	const header = (c: ReportColumn) => {
		const active = sort?.key === c.key;
		return (
			<th
				key={c.key}
				scope="col"
				aria-sort={active ? (sort!.direction === "asc" ? "ascending" : "descending") : "none"}
				className={cn(
					"sticky top-0 z-[1] px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b",
					c.kind === "measure" ? "text-right" : "text-left",
					t.isDark ? "bg-gray-800 border-gray-700 text-gray-300" : "bg-gray-50 border-gray-200 text-gray-600",
				)}
			>
				<button
					type="button"
					onClick={() =>
						onSort(
							active
								? sort!.direction === "desc"
									? { key: c.key, direction: "asc" }
									: null
								: { key: c.key, direction: c.kind === "measure" ? "desc" : "asc" },
						)
					}
					className={cn("inline-flex items-center gap-1 hover:underline", c.kind === "measure" && "flex-row-reverse")}
					title={c.description}
				>
					{c.label}
					{active ? sort!.direction === "asc" ? <ChevronUp size={12} /> : <ChevronDown size={12} /> : null}
				</button>
			</th>
		);
	};

	if (!hasGroups) return null;

	return (
		<div className={cn("rounded-2xl border overflow-hidden", t.isDark ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200")}>
			{result.truncated && (
				<div className={cn("flex items-center gap-2 px-4 py-2.5 text-xs border-b", t.isDark ? "bg-amber-500/10 text-amber-200 border-gray-700" : "bg-amber-50 text-amber-800 border-amber-100")}>
					<AlertTriangle size={14} />
					Showing the first {result.rows.length.toLocaleString()} rows. Add a filter or a shorter period to see everything.
				</div>
			)}
			<div className="overflow-auto max-h-[560px]">
				<table className="w-full text-sm">
					<thead>
						<tr>{result.columns.map(header)}</tr>
					</thead>
					<tbody>
						{rows.length === 0 ? (
							<tr>
								<td colSpan={result.columns.length} className={cn("px-4 py-10 text-center", t.textSecondary)}>
									Nothing matches this period and these filters.
								</td>
							</tr>
						) : (
							rows.map((r, i) => (
								<tr key={i} className={cn("border-b last:border-0", t.isDark ? "border-gray-700/60 hover:bg-gray-700/30" : "border-gray-100 hover:bg-gray-50/80")}>
									{result.columns.map((c) => (
										<td
											key={c.key}
											className={cn(
												"px-4 py-2.5 whitespace-nowrap",
												c.kind === "measure" ? "text-right tabular-nums" : "text-left",
												c.kind === "dimension" ? t.text : t.isDark ? "text-gray-200" : "text-gray-800",
											)}
										>
											{formatValue(r[c.key], c.format, result.currency, { grain: c.grain })}
										</td>
									))}
								</tr>
							))
						)}
					</tbody>
					{rows.length > 0 && (
						<tfoot>
							<tr className={cn("border-t-2 font-semibold", t.isDark ? "border-gray-600 bg-gray-800" : "border-gray-200 bg-gray-50")}>
								{result.columns.map((c, i) => (
									<td key={c.key} className={cn("px-4 py-2.5 whitespace-nowrap", c.kind === "measure" ? "text-right tabular-nums" : "text-left", t.text)}>
										{c.kind === "measure" ? formatValue(result.totals[c.key], c.format, result.currency) : i === 0 ? "Total" : ""}
									</td>
								))}
							</tr>
						</tfoot>
					)}
				</table>
			</div>
			<div className={cn("flex items-center justify-between px-4 py-2.5 text-xs border-t", t.isDark ? "border-gray-700 text-gray-400" : "border-gray-100 text-gray-500")}>
				<span>
					{result.rows.length.toLocaleString()} {result.rows.length === 1 ? "row" : "rows"} · {formatDay(result.period.from)} – {formatDay(result.period.to)}
				</span>
				{shown < result.rows.length && (
					<button onClick={() => setShown((n) => n + PAGE_SIZE * 5)} className="font-semibold text-amber-600 hover:underline">
						Show more
					</button>
				)}
			</div>
		</div>
	);
}
