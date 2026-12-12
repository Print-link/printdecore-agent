import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { ReportResult } from "../../../types/reports";
import { formatDay, formatValue, percentChange } from "./reportConfig";

function fileBase(name: string, result: ReportResult): string {
	const slug = name.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "report";
	return `${slug}-${result.period.from}-to-${result.period.to}`;
}

function download(blob: Blob, filename: string) {
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value: unknown): string {
	const s = value === null || value === undefined ? "" : String(value);
	// Stop spreadsheet apps from running cell contents as formulas
	const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
	return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Every row, with plain numbers so a spreadsheet can total them */
export function downloadCsv(name: string, result: ReportResult) {
	const cols = result.columns;
	const lines = [
		cols.map((c) => csvCell(c.format === "currency" && result.currency ? `${c.label} (${result.currency})` : c.label)).join(","),
		...result.rows.map((r) => cols.map((c) => csvCell(r[c.key])).join(",")),
	];
	if (cols.some((c) => c.kind === "dimension")) {
		lines.push(cols.map((c, i) => csvCell(c.kind === "measure" ? result.totals[c.key] : i === 0 ? "Total" : "")).join(","));
	} else {
		lines.push(cols.map((c) => csvCell(result.totals[c.key])).join(","));
	}
	download(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }), `${fileBase(name, result)}.csv`);
}

/** Draw the on-screen chart onto a canvas so it can go in the PDF */
async function chartImage(container: HTMLElement | null): Promise<{ data: string; ratio: number } | null> {
	const svg = container?.querySelector("svg.recharts-surface") as SVGSVGElement | null;
	if (!svg) return null;
	const { width, height } = svg.getBoundingClientRect();
	if (!width || !height) return null;
	const clone = svg.cloneNode(true) as SVGSVGElement;
	clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
	clone.setAttribute("width", String(width));
	clone.setAttribute("height", String(height));
	// The page's font isn't inside the SVG, so name a common one explicitly
	clone.setAttribute("font-family", "Helvetica, Arial, sans-serif");
	clone.querySelectorAll("text").forEach((el) => el.setAttribute("font-family", "Helvetica, Arial, sans-serif"));
	const xml = new XMLSerializer().serializeToString(clone);
	const img = new Image();
	img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
	await new Promise<void>((resolve, reject) => {
		img.onload = () => resolve();
		img.onerror = () => reject(new Error("chart image"));
	});
	const scale = 2;
	const canvas = document.createElement("canvas");
	canvas.width = width * scale;
	canvas.height = height * scale;
	const ctx = canvas.getContext("2d");
	if (!ctx) return null;
	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
	return { data: canvas.toDataURL("image/png"), ratio: height / width };
}

/** PDF fonts can't draw ₵ or ₦, so money uses the currency code */
function pdfValue(value: unknown, fmt: ReportResult["columns"][number]["format"], result: ReportResult, grain?: ReportResult["columns"][number]["grain"]) {
	if (fmt === "currency") {
		const n = Number(value ?? 0).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		return result.currency ? `${result.currency} ${n}` : n;
	}
	return formatValue(value, fmt, null, { grain });
}

export async function downloadPdf(name: string, result: ReportResult, chartContainer: HTMLElement | null) {
	const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
	const pageW = doc.internal.pageSize.getWidth();
	const margin = 14;
	let y = 18;

	doc.setFont("helvetica", "bold");
	doc.setFontSize(18);
	doc.setTextColor(20, 26, 38);
	doc.text(name, margin, y);
	y += 6;
	doc.setFont("helvetica", "normal");
	doc.setFontSize(10);
	doc.setTextColor(91, 98, 112);
	const compared = result.previousPeriod
		? `  ·  compared with ${formatDay(result.previousPeriod.from)} – ${formatDay(result.previousPeriod.to)}`
		: "";
	doc.text(`${formatDay(result.period.from)} – ${formatDay(result.period.to)}${compared}`, margin, y);
	y += 5;
	doc.text(result.branches.map((b) => b.name).join(", "), margin, y);
	y += 8;

	// Headline numbers
	const measures = result.columns.filter((c) => c.kind === "measure");
	const cardW = (pageW - margin * 2 - (Math.min(measures.length, 4) - 1) * 4) / Math.min(measures.length, 4);
	measures.forEach((m, i) => {
		const col = i % 4;
		const row = Math.floor(i / 4);
		const x = margin + col * (cardW + 4);
		const top = y + row * 22;
		doc.setDrawColor(227, 230, 234);
		doc.roundedRect(x, top, cardW, 18, 2, 2);
		doc.setFontSize(8);
		doc.setTextColor(91, 98, 112);
		doc.text(m.label, x + 3, top + 5);
		doc.setFontSize(13);
		doc.setFont("helvetica", "bold");
		doc.setTextColor(20, 26, 38);
		doc.text(pdfValue(result.totals[m.key], m.format, result), x + 3, top + 12);
		doc.setFont("helvetica", "normal");
		const change = result.previousTotals ? percentChange(result.totals[m.key], result.previousTotals[m.key]) : null;
		if (change !== null) {
			doc.setFontSize(8);
			doc.setTextColor(91, 98, 112);
			doc.text(`${change >= 0 ? "+" : ""}${change.toFixed(1)}% vs previous`, x + 3, top + 16);
		}
	});
	y += Math.ceil(measures.length / 4) * 22 + 4;

	try {
		const img = await chartImage(chartContainer);
		if (img) {
			const w = pageW - margin * 2;
			const h = Math.min(w * img.ratio, 80);
			doc.addImage(img.data, "PNG", margin, y, h / img.ratio, h);
			y += h + 6;
		}
	} catch {
		// The chart is a nice extra; the table carries the numbers
	}

	if (result.columns.some((c) => c.kind === "dimension")) {
		autoTable(doc, {
			startY: y,
			margin: { left: margin, right: margin },
			head: [result.columns.map((c) => c.label)],
			body: result.rows.map((r) => result.columns.map((c) => pdfValue(r[c.key], c.format, result, c.grain))),
			foot: [result.columns.map((c, i) => (c.kind === "measure" ? pdfValue(result.totals[c.key], c.format, result) : i === 0 ? "Total" : ""))],
			styles: { fontSize: 8.5, cellPadding: 2.2, textColor: [20, 26, 38] },
			headStyles: { fillColor: [243, 244, 246], textColor: [42, 49, 66], fontStyle: "bold" },
			footStyles: { fillColor: [243, 244, 246], textColor: [20, 26, 38], fontStyle: "bold" },
			showFoot: "lastPage",
			columnStyles: Object.fromEntries(result.columns.map((c, i) => [i, { halign: c.kind === "measure" ? "right" : "left" }])),
			didParseCell: (cell) => {
				// Line headings and totals up with their numbers
				if (result.columns[cell.column.index]?.kind === "measure") cell.cell.styles.halign = "right";
			},
			alternateRowStyles: { fillColor: [250, 250, 251] },
		});
	}

	const pages = doc.getNumberOfPages();
	for (let p = 1; p <= pages; p++) {
		doc.setPage(p);
		doc.setFontSize(8);
		doc.setTextColor(138, 144, 156);
		doc.text(`Printdecore · generated ${new Date(result.generatedAt).toLocaleString("en-GB")}`, margin, doc.internal.pageSize.getHeight() - 8);
		doc.text(`Page ${p} of ${pages}`, pageW - margin, doc.internal.pageSize.getHeight() - 8, { align: "right" });
	}

	doc.save(`${fileBase(name, result)}.pdf`);
}
