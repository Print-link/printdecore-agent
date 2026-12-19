/**
 * The shop's billing details: printed on every invoice, and a billing email
 * that gets a copy of receipts and reminders (an accounts team, say).
 */
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { subscriptionApi, type BillingProfile } from "../../../../services/api/subscriptions";
import { Button, Input, Skeleton } from "../../../../components/ui";
import { useToast } from "../../../../contexts/ToastContext";
import { useThemeClasses } from "../../../../lib/theme";
import { cn } from "../../../../lib/utils";

const EMPTY: BillingProfile = { businessName: null, taxId: null, billingEmail: null, address: null };
const KEY = ["billingProfile"];

export default function BillingDetails() {
	const t = useThemeClasses();
	const queryClient = useQueryClient();
	const { success, error } = useToast();
	const q = useQuery({ queryKey: KEY, queryFn: subscriptionApi.getBillingProfile, retry: false });
	const [form, setForm] = useState<BillingProfile>(EMPTY);

	useEffect(() => {
		if (q.data) setForm(q.data);
	}, [q.data]);

	const save = useMutation({
		mutationFn: () => subscriptionApi.saveBillingProfile(form),
		onSuccess: (saved) => {
			queryClient.setQueryData(KEY, saved);
			success("Billing details saved. They'll appear on your invoices.");
		},
		onError: (e: unknown) =>
			error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "We couldn't save your billing details."),
	});

	// An older backend without billing details: say nothing
	if (q.isError) return null;

	const saved = q.data ?? EMPTY;
	const changed = (Object.keys(EMPTY) as Array<keyof BillingProfile>).some((k) => (form[k] ?? "") !== (saved[k] ?? ""));
	const field = (key: keyof BillingProfile) => ({
		value: form[key] ?? "",
		onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value }),
	});

	return (
		<div>
			<h3 className={cn("text-lg font-semibold", t.text)}>Billing details</h3>
			<p className={cn("mt-1 text-sm", t.textSecondary)}>
				Printed on your invoices. All optional.
			</p>
			{q.isLoading ? (
				<Skeleton className="mt-4 h-56 rounded-xl" />
			) : (
				<form
					className={cn(
						"mt-4 grid gap-4 rounded-xl p-5 sm:grid-cols-2",
						t.isDark ? "bg-gray-800 ring-1 ring-gray-700" : "bg-white ring-1 ring-gray-200",
					)}
					onSubmit={(e) => {
						e.preventDefault();
						save.mutate();
					}}
				>
					<Input label="Business name" placeholder="As registered" maxLength={120} aria-label="Business name" {...field("businessName")} />
					<Input label="Tax number (TIN)" placeholder="e.g. C0012345678" maxLength={40} aria-label="Tax number (TIN)" {...field("taxId")} />
					<div className="sm:col-span-2">
						<Input
							label="Billing email"
							type="email"
							placeholder="accounts@yourshop.com"
							maxLength={160}
							aria-label="Billing email" {...field("billingEmail")}
						/>
						<p className={cn("mt-1 text-xs", t.textTertiary)}>
							Gets a copy of every receipt and payment reminder, as well as you.
						</p>
					</div>
					<div className="sm:col-span-2">
						<label className={cn("mb-1 block text-sm font-medium", t.textSecondary)} htmlFor="billing-address">
							Address
						</label>
						<textarea
							id="billing-address"
							rows={3}
							maxLength={300}
							placeholder="Street, area, city"
							className={cn(
								"w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-400",
								t.isDark ? "border-gray-600 bg-gray-900 text-gray-100" : "border-gray-300 bg-white text-gray-900",
							)}
							{...field("address")}
						/>
					</div>
					<div className="flex justify-end sm:col-span-2">
						<Button type="submit" loading={save.isPending} disabled={!changed}>
							Save billing details
						</Button>
					</div>
				</form>
			)}
		</div>
	);
}
