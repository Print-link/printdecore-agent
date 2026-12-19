/**
 * One plan payment as a paid invoice, on a white sheet that prints cleanly
 * (Print / Save as PDF prints the sheet alone, without the dashboard around it).
 */
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { subscriptionApi } from "../../../../services/api/subscriptions";
import { METHOD_LABEL } from "./methodLabels";
import { Button, Skeleton } from "../../../../components/ui";
import { useThemeClasses } from "../../../../lib/theme";
import { cn } from "../../../../lib/utils";

const ghs = (pesewas: number) =>
	`GHS ${(pesewas / 100).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });


const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  .invoice-sheet, .invoice-sheet * { visibility: visible !important; }
  .invoice-sheet { position: absolute; inset: 0 auto auto 0; width: 100%; box-shadow: none !important; border: 0 !important; margin: 0 !important; }
  @page { margin: 16mm; }
}`;

export default function InvoiceView({ invoiceNumber }: { invoiceNumber: string }) {
	const t = useThemeClasses();
	const q = useQuery({
		queryKey: ["billingInvoice", invoiceNumber],
		queryFn: () => subscriptionApi.getInvoice(invoiceNumber),
		retry: false,
	});

	const back = (
		<Link to="/app/settings/billing" className={cn("text-sm font-medium hover:underline", t.textSecondary)}>
			← Billing
		</Link>
	);

	if (q.isLoading) return <Skeleton className="h-[40rem] max-w-3xl rounded-xl" />;
	if (q.isError || !q.data) {
		return (
			<div className="space-y-3">
				{back}
				<p className={cn("text-sm", t.textSecondary)}>We couldn't find that invoice.</p>
			</div>
		);
	}

	const inv = q.data;
	const b = inv.billingDetails;
	const billedTo = b.businessName || inv.ownerName || inv.ownerEmail;
	const cycle = inv.billingCycle === "yearly" ? "1 year" : "1 month";

	return (
		<div className="max-w-3xl space-y-4">
			<style>{PRINT_CSS}</style>
			<div className="flex flex-wrap items-center justify-between gap-3">
				{back}
				<Button onClick={() => window.print()}>Print or save as PDF</Button>
			</div>

			<article className="invoice-sheet rounded-xl bg-white p-8 text-gray-900 shadow-sm ring-1 ring-gray-200 sm:p-12">
				<header className="flex flex-wrap items-start justify-between gap-6">
					<div>
						<p className="text-2xl font-bold tracking-tight">Printdecore</p>
						<p className="mt-1 text-sm text-gray-500">printdecore.com</p>
					</div>
					<div className="text-right">
						<p className="text-sm font-semibold uppercase tracking-[0.18em] text-gray-500">Invoice</p>
						<p className="mt-1 font-mono text-lg font-semibold">{inv.invoiceNumber}</p>
						<span className="mt-2 inline-block rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700">
							Paid
						</span>
					</div>
				</header>

				<section className="mt-10 grid gap-8 sm:grid-cols-2">
					<div>
						<p className="text-xs font-semibold uppercase tracking-wider text-gray-500">Billed to</p>
						<p className="mt-2 font-semibold">{billedTo}</p>
						{b.businessName && inv.ownerName && <p className="text-sm text-gray-600">Attn: {inv.ownerName}</p>}
						{b.address && <p className="whitespace-pre-line text-sm text-gray-600">{b.address}</p>}
						<p className="text-sm text-gray-600">{b.billingEmail || inv.ownerEmail}</p>
						{inv.ownerPhone && <p className="text-sm text-gray-600">{inv.ownerPhone}</p>}
						{b.taxId && <p className="mt-1 text-sm text-gray-600">Tax number: {b.taxId}</p>}
					</div>
					<dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm sm:justify-self-end">
						<dt className="text-gray-500">Invoice date</dt>
						<dd className="whitespace-nowrap text-right font-medium">{day(inv.paidAt)}</dd>
						<dt className="text-gray-500">Paid on</dt>
						<dd className="whitespace-nowrap text-right font-medium">{day(inv.paidAt)}</dd>
						<dt className="text-gray-500">Paid by</dt>
						<dd className="whitespace-nowrap text-right font-medium">{inv.method ? METHOD_LABEL[inv.method] : "Paystack"}</dd>
						<dt className="text-gray-500">Reference</dt>
						<dd className="break-all text-right font-mono text-xs leading-5">{inv.reference}</dd>
					</dl>
				</section>

				<table className="mt-10 w-full text-sm">
					<thead>
						<tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wider text-gray-500">
							<th className="pb-3 font-semibold">Description</th>
							<th className="pb-3 font-semibold">Period</th>
							<th className="pb-3 text-right font-semibold">Amount</th>
						</tr>
					</thead>
					<tbody>
						<tr className="border-b border-gray-100 align-top">
							<td className="py-4">
								<p className="font-semibold">Printdecore {inv.planName} plan</p>
								<p className="text-gray-500">{cycle}</p>
							</td>
							<td className="whitespace-nowrap py-4 pr-4 text-gray-700">
								{inv.periodStart && inv.periodEnd ? `${day(inv.periodStart)} to ${day(inv.periodEnd)}` : "—"}
							</td>
							<td className="py-4 text-right font-medium tabular-nums">{ghs(inv.amount)}</td>
						</tr>
					</tbody>
					<tfoot>
						<tr>
							<td colSpan={2} className="pt-4 text-right text-gray-500">
								Total
							</td>
							<td className="pt-4 text-right text-lg font-bold tabular-nums">{ghs(inv.amount)}</td>
						</tr>
						<tr>
							<td colSpan={2} className="pt-1 text-right text-gray-500">
								Amount due
							</td>
							<td className="pt-1 text-right font-semibold tabular-nums">{ghs(0)}</td>
						</tr>
					</tfoot>
				</table>

				<footer className="mt-12 border-t border-gray-100 pt-6 text-xs leading-relaxed text-gray-500">
					Thank you for using Printdecore. Questions about this invoice? Reply to your receipt email or write to us
					from printdecore.com.
				</footer>
			</article>
		</div>
	);
}
