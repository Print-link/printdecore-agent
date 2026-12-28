import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Document, Page, pdfjs } from "react-pdf";
import { Button, Card, Modal } from "../../../components/ui";
import { useShopPromos, type BranchPromo as Promo } from "../../../hooks/useShopPromos";
import { discountApi } from "../../../services/api/discounts";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import type { Branch } from "../../../types";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

const cedis = (n: number) => `GHS ${n.toLocaleString("en-GH", { maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Codes Printdecore has set up for the shop's branches, each with a designed promo to print or share. Nothing when there are none. */
export function PrintdecorePromos({ branches }: { branches: Branch[] }) {
	const theme = useThemeClasses();
	const [viewing, setViewing] = useState<Promo | null>(null);
	const { promos, markSeen } = useShopPromos();
	// On screen now, so the alert has done its job
	useEffect(markSeen, [markSeen]);

	if (!promos.length) return null;
	return (
		<Card>
			<div className={cn("p-4 border-b", theme.border)}>
				<h3 className={cn("text-sm font-semibold", theme.text)}>From Printdecore</h3>
				<p className={cn("text-xs mt-0.5", theme.textSecondary)}>Printdecore pays for these. You still earn your full price.</p>
			</div>
			<ul className="divide-y divide-gray-200 dark:divide-gray-700">
				{promos.map((p) => (
					<li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
						<div className="min-w-0">
							<p className={cn("font-mono text-sm font-bold break-all", theme.text)}>{p.code}</p>
							<p className={cn("text-xs mt-0.5", theme.textSecondary)}>
								{[
									branches.length > 1 && p.branchName,
									p.offer,
									p.minOrderAmount && `Orders from ${cedis(p.minOrderAmount)}`,
									p.expiresAt && `Ends ${day(p.expiresAt)}`,
								]
									.filter(Boolean)
									.join(" · ")}
							</p>
						</div>
						<Button variant="secondary" size="sm" className="shrink-0" onClick={() => setViewing(p)}>
							View promo
						</Button>
					</li>
				))}
			</ul>
			<Modal open={!!viewing} onClose={() => setViewing(null)} title={`${viewing?.code ?? ""} promo`}>
				{viewing && <PromoPreview promo={viewing} />}
			</Modal>
		</Card>
	);
}

function PromoPreview({ promo }: { promo: Promo }) {
	const theme = useThemeClasses();
	const { data: file, isError, refetch } = useQuery({
		queryKey: ["shop-promo-pdf", promo.id, promo.offer, promo.minOrderAmount, promo.expiresAt],
		queryFn: () => discountApi.getPromoPdf(promo.branchId, promo.id),
	});
	// A4, kept short enough for the buttons to stay on the screen
	const [width] = useState(() => Math.min(320, window.innerWidth - 80, (window.innerHeight - 260) / 1.414));
	const waiting = (text: string) => <p className={cn("text-sm", theme.textSecondary)}>{text}</p>;

	return (
		<div className="flex flex-col items-center gap-5">
			<div style={{ width, height: width * 1.414 }} className="flex items-center justify-center rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800">
				{file ? (
					<Document file={file} loading={waiting("Loading...")} error={waiting("Couldn't show it here. Download it instead.")}>
						<Page pageNumber={1} width={width} devicePixelRatio={Math.max(2, window.devicePixelRatio)} renderTextLayer={false} renderAnnotationLayer={false} />
					</Document>
				) : (
					waiting(isError ? "Couldn't make the promo." : "Loading...")
				)}
			</div>
			{isError ? (
				<Button onClick={() => refetch()}>Try again</Button>
			) : (
				<Button
					disabled={!file}
					onClick={() => {
						const url = URL.createObjectURL(file!);
						const a = document.createElement("a");
						a.href = url;
						a.download = `${promo.code}-promo.pdf`;
						a.click();
						setTimeout(() => URL.revokeObjectURL(url), 60_000);
					}}
				>
					Download PDF
				</Button>
			)}
		</div>
	);
}
