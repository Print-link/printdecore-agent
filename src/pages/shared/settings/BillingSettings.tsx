/**
 * Billing
 *
 * The shop's plan and the plans it can move to, as a row of plan cards:
 * name and who it's for, the price with a small pill under it (the founding
 * price for founding agents, otherwise the yearly saving), the plan's sizes
 * as ruled rows, one full-width button, and the plan's features as chips.
 *
 * Two ways to pay for a paid plan:
 *   - Pay each time: mobile money, bank transfer or card, for a month or a
 *     year. Nothing renews by itself; reminders come 7, 3 and 1 days ahead.
 *     Paying during a trial keeps its free days; paying early keeps the days
 *     left.
 *   - Card that renews: a Paystack subscription, charged each month or year.
 *
 * Paying opens Paystack; Paystack sends the agent back here with a
 * reference, and the webhook turns the plan on a moment later.
 *
 * Also here: the shop's billing details (printed on invoices) and its
 * payments, each with an invoice at /app/settings/billing/invoices/<number>.
 */

import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
	subscriptionApi,
	NO_FOUNDING,
	withPlanDefaults as withDefaults,
	type CurrentPlanResponse,
	type Plan,
	type PlanPayment,
} from "../../../services/api/subscriptions";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import { Button, Modal, PageHeader, Section, Skeleton } from "../../../components/ui";
import { useToast } from "../../../contexts/ToastContext";
import BillingDetails from "./billing/BillingDetails";
import InvoiceView from "./billing/InvoiceView";
import { METHOD_LABEL } from "./billing/methodLabels";

type Cycle = "monthly" | "yearly";
/** once: pay each time (MoMo, bank, card). card: a card that renews. */
type PayMethod = "once" | "card";

const CONTACT_URL = "https://printdecore.com/en-gh/contact";

const cedis = (pesewas: number) =>
	(pesewas / 100).toLocaleString("en-GH", { maximumFractionDigits: 2 });
const ghs = (pesewas: number) => `GHS ${cedis(pesewas)}`;
const day = (iso: string) =>
	new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const amount = (n: number) => (n < 0 ? "Unlimited" : n.toLocaleString("en-GH"));

/** Starter: a commission, no fee */
const isCommissionPlan = (p: Plan) => p.priceMonthly === 0 && p.commissionRate > 0;

// ─── Page ────────────────────────────────────────────────────────────

export default function BillingSettings() {
	const { pathname } = useLocation();
	const invoice = pathname.match(/\/billing\/invoices\/([^/]+)/)?.[1];
	if (invoice) return <InvoiceView invoiceNumber={decodeURIComponent(invoice)} />;
	return <BillingOverview />;
}

function BillingOverview() {
	const t = useThemeClasses();
	const queryClient = useQueryClient();
	const { success, error: showError, info } = useToast();
	const [params, setParams] = useSearchParams();
	const [cycle, setCycle] = useState<Cycle>("monthly");
	const [method, setMethod] = useState<PayMethod>("once");
	const [confirm, setConfirm] = useState<
		{ kind: "start"; plan: Plan } | { kind: "payg" } | null
	>(null);

	const plansQuery = useQuery({
		queryKey: ["billingPlans"],
		queryFn: subscriptionApi.getPlans,
		staleTime: 10 * 60_000,
	});
	const currentQuery = useQuery({
		queryKey: ["billingCurrent"],
		queryFn: subscriptionApi.getCurrent,
	});

	// Back from Paystack: the webhook switches the plan on in a few seconds
	useEffect(() => {
		if (!params.get("reference") && !params.get("trxref")) return;
		success("Payment received. Your new plan switches on in a moment.", "Thank you");
		const timers = [3000, 8000, 15000].map((ms) =>
			window.setTimeout(() => {
				queryClient.invalidateQueries({ queryKey: ["billingCurrent"] });
				queryClient.invalidateQueries({ queryKey: ["planAccess"] });
				queryClient.invalidateQueries({ queryKey: ["billingPayments"] });
			}, ms),
		);
		const next = new URLSearchParams(params);
		next.delete("reference");
		next.delete("trxref");
		setParams(next, { replace: true });
		return () => timers.forEach(window.clearTimeout);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const payOnce = useMutation({
		mutationFn: (p: { plan: Plan; cycle: Cycle }) =>
			subscriptionApi.payOnce({ planSlug: p.plan.slug, billingCycle: p.cycle }),
		onSuccess: (res) => {
			window.location.href = res.authorizationUrl;
		},
		onError: (e: unknown) =>
			showError(errorMessage(e, "We couldn't open the payment page. Try again.")),
	});

	const subscribe = useMutation({
		mutationFn: (plan: Plan) =>
			subscriptionApi.subscribe({ planSlug: plan.slug, billingCycle: cycle }),
		onSuccess: (res) => {
			window.location.href = res.authorizationUrl;
		},
		onError: (e: unknown) =>
			showError(errorMessage(e, "We couldn't open the payment page. Try again.")),
	});

	const refreshBilling = () => {
		queryClient.invalidateQueries({ queryKey: ["billingCurrent"] });
		queryClient.invalidateQueries({ queryKey: ["planAccess"] });
		queryClient.invalidateQueries({ queryKey: ["billingPayments"] });
	};

	const cancel = useMutation({
		mutationFn: subscriptionApi.cancel,
		onSuccess: (res) => {
			setConfirm(null);
			info(res.message);
			refreshBilling();
		},
		onError: (e: unknown) => showError(errorMessage(e, "We couldn't change your plan. Try again.")),
	});

	const resume = useMutation({
		mutationFn: subscriptionApi.resume,
		onSuccess: (res) => {
			success(res.message);
			refreshBilling();
		},
		onError: (e: unknown) => showError(errorMessage(e, "We couldn't turn renewal back on. Try again.")),
	});

	const paymentsQuery = useQuery({
		queryKey: ["billingPayments"],
		queryFn: subscriptionApi.getPayments,
		retry: false,
	});

	const updateCard = useMutation({
		mutationFn: subscriptionApi.updatePaymentMethod,
		onSuccess: (res) => window.open(res.url, "_blank", "noopener"),
		onError: (e: unknown) => showError(errorMessage(e, "We couldn't open the card page. Try again.")),
	});

	const plans = (plansQuery.data ?? []).map(withDefaults);
	const current: CurrentPlanResponse | undefined = currentQuery.data
		? {
				...currentQuery.data,
				plan: withDefaults(currentQuery.data.plan),
				subscription: { ...currentQuery.data.subscription, isFounding: currentQuery.data.subscription?.isFounding ?? false },
				founding: currentQuery.data.founding ?? NO_FOUNDING,
			}
		: undefined;
	const loading = plansQuery.isLoading || currentQuery.isLoading;

	const choose = (plan: Plan) => {
		if (method === "once") payOnce.mutate({ plan, cycle });
		else if (current?.isTrialing) setConfirm({ kind: "start", plan });
		else subscribe.mutate(plan);
	};
	// Pay again for the plan the shop is on, for the same period
	const payAgain = () => {
		if (!current) return;
		payOnce.mutate({ plan: current.plan, cycle: (current.subscription.billingCycle as Cycle) ?? "monthly" });
	};
	// An active card plan has to stop renewing before it can be paid another way
	const cardRenews =
		!!current?.paysByCard && current.subscription.status === "active" && !current.subscription.cancelAtPeriodEnd;
	const busyPlanId =
		(payOnce.isPending && payOnce.variables?.plan.id) || (subscribe.isPending && subscribe.variables?.id) || null;

	return (
		<Section>
			<PageHeader
				title="Billing"
				description="Your plan, and the plans you can move to. Prices are in Ghana cedis."
			/>

			<div className="mt-6 space-y-6">
				{loading ? (
					<Skeleton className="h-28 rounded-xl" />
				) : current ? (
					<CurrentPlanBanner
						current={current}
						onUpdateCard={() => updateCard.mutate()}
						updatingCard={updateCard.isPending}
						onPayNow={payAgain}
						paying={payOnce.isPending}
						onResume={() => resume.mutate()}
						resuming={resume.isPending}
					/>
				) : null}

				<div className="flex flex-wrap items-center justify-between gap-3">
					<h3 className={cn("text-lg font-semibold", t.text)}>Plans</h3>
					<div className="flex flex-wrap items-center gap-3">
						<MethodSwitch value={method} onChange={setMethod} />
						<CycleSwitch value={cycle} onChange={setCycle} />
					</div>
				</div>
				<p className={cn("-mt-3 text-sm", t.textSecondary)}>
					{method === "once"
						? cardRenews
							? "Your plan renews from your card. To pay with mobile money instead, turn off renewal first (choose Starter), then pay here."
							: `Pay for ${cycle === "monthly" ? "a month" : "a year"} with mobile money, bank transfer or card. Nothing renews by itself: we remind you before it's due.${current?.isTrialing ? " Paying during your trial keeps your free days." : ""}`
						: `Your card is charged every ${cycle === "monthly" ? "month" : "year"} until you turn renewal off.`}
				</p>

				{loading ? (
					<div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(18.5rem,1fr))]">
						{[0, 1, 2, 3].map((i) => (
							<Skeleton key={i} className="h-[34rem] rounded-xl" />
						))}
					</div>
				) : plansQuery.isError || currentQuery.isError ? (
					<p className={cn("text-sm", t.textSecondary)}>
						We couldn't load the plans. Refresh the page to try again.
					</p>
				) : (
					<div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(18.5rem,1fr))]">
						{plans.map((plan) => (
							<PlanCard
								key={plan.id}
								plan={plan}
								cycle={cycle}
								current={current!}
								method={method}
								busy={busyPlanId === plan.id}
								onChoose={() => choose(plan)}
								onPayAsYouGo={() => setConfirm({ kind: "payg" })}
								onResume={() => resume.mutate()}
							/>
						))}
					</div>
				)}

				<Payments payments={paymentsQuery.data ?? []} />

				<BillingDetails />

				<div className={cn("space-y-1 text-xs leading-relaxed", t.textTertiary)}>
					<p>
						Payments go through Paystack. Pay each time with mobile money, bank transfer or card, or let a card
						renew automatically. Either way you get reminders before a payment is due, and a receipt and
						invoice after it.
					</p>
					<p>
						If a payment is late, your plan keeps working for a few days. If it still isn't paid, your shop moves
						to Starter: nothing is locked away, your orders keep coming in, and you can pay again any time.
					</p>
					<p>
						Order counts show what a plan is sized for. Your customers can always order, even past the
						count.
					</p>
				</div>
			</div>

			{confirm?.kind === "start" && current && (
				<Modal open onClose={() => setConfirm(null)} title={`Start ${confirm.plan.name} now?`}>
					<p className={cn("text-sm leading-relaxed", t.textSecondary)}>
						You're on a free trial until {day(current.subscription.trialEndsAt!)}
						{current.daysRemaining ? ` (${current.daysRemaining} days left)` : ""}. Paying for{" "}
						{confirm.plan.name} now ends the free trial today.
					</p>
					<div className="mt-6 flex justify-end gap-3">
						<Button variant="secondary" onClick={() => setConfirm(null)}>
							Keep my free trial
						</Button>
						<Button
							loading={subscribe.isPending}
							onClick={() => subscribe.mutate(confirm.plan)}
						>
							Start {confirm.plan.name} now
						</Button>
					</div>
				</Modal>
			)}

			{confirm?.kind === "payg" && current && (
				<Modal open onClose={() => setConfirm(null)} title="Move to Starter?">
					<p className={cn("text-sm leading-relaxed", t.textSecondary)}>
						You keep {current.plan.name} until the end of this billing period
						{current.subscription.currentPeriodEnd
							? `, ${day(current.subscription.currentPeriodEnd)}`
							: ""}
						. After that there's no monthly fee, and you pay a commission on each paid online order.
					</p>
					<div className="mt-6 flex justify-end gap-3">
						<Button variant="secondary" onClick={() => setConfirm(null)}>
							Keep {current.plan.name}
						</Button>
						<Button loading={cancel.isPending} onClick={() => cancel.mutate()}>
							Move to Starter
						</Button>
					</div>
				</Modal>
			)}
		</Section>
	);
}

// ─── Current plan ────────────────────────────────────────────────────

function CurrentPlanBanner({
	current,
	onUpdateCard,
	updatingCard,
	onPayNow,
	paying,
	onResume,
	resuming,
}: {
	current: CurrentPlanResponse;
	onUpdateCard: () => void;
	updatingCard: boolean;
	onPayNow: () => void;
	paying: boolean;
	onResume: () => void;
	resuming: boolean;
}) {
	const t = useThemeClasses();
	const { plan, subscription: sub, isTrialing, daysRemaining, founding } = current;
	const byCard = current.paysByCard ?? !!sub.paystackSubscriptionCode;
	const period = sub.billingCycle === "yearly" ? "year" : "month";

	let status: ReactNode;
	if (isTrialing && sub.trialEndsAt) {
		status = (
			<>
				Free until <strong className={t.text}>{day(sub.trialEndsAt)}</strong>
				{daysRemaining != null && ` (${daysRemaining} days left)`}.
				{founding.foundingPricesActive && founding.foundingPricesUntil && (
					<> After that, as a founding agent, you pay founding prices until {day(founding.foundingPricesUntil)}.</>
				)}
			</>
		);
	} else if (sub.status === "past_due" && !byCard) {
		status = (
			<>
				Your payment is due.{" "}
				{current.graceEndsAt ? (
					<>
						Pay by <strong className={t.text}>{day(current.graceEndsAt)}</strong> to keep {plan.name}; after that your
						shop moves to Starter.
					</>
				) : (
					<>Pay to keep {plan.name}.</>
				)}
			</>
		);
	} else if (sub.status === "past_due") {
		status = current.graceEndsAt ? (
			<>
				Your last payment didn't go through. Update your card by <strong className={t.text}>{day(current.graceEndsAt)}</strong>{" "}
				to keep {plan.name}; after that your shop moves to Starter.
			</>
		) : (
			<>Your last payment didn't go through. Update your card to keep {plan.name}.</>
		);
	} else if (sub.status === "active" && sub.cancelAtPeriodEnd && sub.currentPeriodEnd) {
		status = (
			<>
				Renewal is off. {plan.name} is yours until <strong className={t.text}>{day(sub.currentPeriodEnd)}</strong>, then
				you're on Starter.
			</>
		);
	} else if (sub.status === "active" && sub.currentPeriodEnd && !byCard) {
		status = (
			<>
				Paid until <strong className={t.text}>{day(sub.currentPeriodEnd)}</strong>. Nothing renews by itself: we'll
				remind you before then, and paying early keeps the days you have left.
				{sub.isFounding && " You're paying the founding price."}
			</>
		);
	} else if (sub.status === "active" && sub.currentPeriodEnd) {
		status = (
			<>
				{sub.billingCycle === "yearly" ? "Yearly" : "Monthly"}, renews {day(sub.currentPeriodEnd)}.
				{sub.isFounding && " You're paying the founding price."}
			</>
		);
	} else if (sub.status === "cancelled" && sub.currentPeriodEnd) {
		status = <>Ends {day(sub.currentPeriodEnd)}. After that you're on Starter.</>;
	} else {
		status = (
			<>
				No monthly fee. You pay {founding.foundingPricesActive && plan.foundingCommissionRate != null
					? `${plan.foundingCommissionRate}% (your founding rate)`
					: `${plan.commissionRate}%`}{" "}
				of each paid online order.
			</>
		);
	}

	return (
		<div
			className={cn(
				"flex flex-wrap items-center justify-between gap-4 rounded-xl p-5",
				t.isDark ? "bg-gray-800 ring-1 ring-gray-700" : "bg-white ring-1 ring-gray-200",
			)}
		>
			<div className="min-w-0">
				<p className={cn("text-xs font-semibold uppercase tracking-wider", t.textTertiary)}>Your plan</p>
				<div className="mt-1 flex flex-wrap items-center gap-2">
					<span className={cn("text-xl font-bold", t.text)}>{plan.name}</span>
					{isTrialing && <Pill tone="amber">Free trial</Pill>}
					{founding.isFoundingAgent && <Pill tone="green">Founding agent</Pill>}
				</div>
				<p className={cn("mt-1 text-sm leading-relaxed", t.textSecondary)}>{status}</p>
			</div>
			{sub.status === "past_due" && byCard && (
				<Button onClick={onUpdateCard} loading={updatingCard}>
					Update card
				</Button>
			)}
			{sub.status === "past_due" && !byCard && (
				<Button onClick={onPayNow} loading={paying}>
					Pay now
				</Button>
			)}
			{sub.status === "active" && !byCard && sub.billingCycle && (
				<Button variant="secondary" onClick={onPayNow} loading={paying}>
					Pay for next {period}
				</Button>
			)}
			{sub.status === "active" && sub.cancelAtPeriodEnd && (
				<Button onClick={onResume} loading={resuming}>
					Keep {plan.name}
				</Button>
			)}
			{sub.status === "active" && byCard && !sub.cancelAtPeriodEnd && sub.billingCycle && (
				<Button variant="secondary" onClick={onUpdateCard} loading={updatingCard}>
					Change card
				</Button>
			)}
		</div>
	);
}

// ─── Monthly / yearly ────────────────────────────────────────────────

function CycleSwitch({ value, onChange }: { value: Cycle; onChange: (c: Cycle) => void }) {
	const t = useThemeClasses();
	return (
		<div
			role="radiogroup"
			aria-label="Billing period"
			className={cn("inline-flex rounded-lg p-1", t.isDark ? "bg-gray-800" : "bg-gray-100")}
		>
			{(["monthly", "yearly"] as const).map((c) => (
				<button
					key={c}
					role="radio"
					aria-checked={value === c}
					onClick={() => onChange(c)}
					className={cn(
						"rounded-md px-4 py-1.5 text-sm font-semibold transition-colors",
						value === c
							? t.isDark
								? "bg-gray-700 text-white shadow-sm"
								: "bg-white text-gray-900 shadow-sm"
							: t.textSecondary,
					)}
				>
					{c === "monthly" ? "Monthly" : "Yearly, 2 months free"}
				</button>
			))}
		</div>
	);
}

function MethodSwitch({ value, onChange }: { value: PayMethod; onChange: (m: PayMethod) => void }) {
	const t = useThemeClasses();
	const options: Array<[PayMethod, string]> = [
		["once", "Pay each time · MoMo, bank, card"],
		["card", "Card that renews"],
	];
	return (
		<div
			role="radiogroup"
			aria-label="How you pay"
			className={cn("inline-flex rounded-lg p-1", t.isDark ? "bg-gray-800" : "bg-gray-100")}
		>
			{options.map(([m, label]) => (
				<button
					key={m}
					role="radio"
					aria-checked={value === m}
					onClick={() => onChange(m)}
					className={cn(
						"rounded-md px-4 py-1.5 text-sm font-semibold transition-colors",
						value === m
							? t.isDark
								? "bg-gray-700 text-white shadow-sm"
								: "bg-white text-gray-900 shadow-sm"
							: t.textSecondary,
					)}
				>
					{label}
				</button>
			))}
		</div>
	);
}

// ─── A plan ──────────────────────────────────────────────────────────

function PlanCard({
	plan,
	cycle,
	current,
	method,
	busy,
	onChoose,
	onPayAsYouGo,
	onResume,
}: {
	plan: Plan;
	cycle: Cycle;
	current: CurrentPlanResponse;
	method: PayMethod;
	busy: boolean;
	onChoose: () => void;
	onPayAsYouGo: () => void;
	onResume: () => void;
}) {
	const t = useThemeClasses();
	const founding = current.founding.foundingPricesActive;
	const isCurrent = current.plan.slug === plan.slug;

	// The price, its unit and the pill under it
	let prefix = "";
	let figure: ReactNode;
	let unit: string;
	let pill: string | null = null;
	if (isCommissionPlan(plan)) {
		figure = `${plan.commissionRate}%`;
		unit = "/ paid order";
		pill =
			founding && plan.foundingCommissionRate != null
				? `${plan.foundingCommissionRate}% for founding agents`
				: "No monthly fee";
	} else {
		const price = cycle === "monthly" ? plan.priceMonthly : plan.priceYearly;
		if (!plan.isSelfServe) prefix = "From";
		figure = (
			<>
				<span className="mr-1 text-xl font-bold">GHS</span>
				{cedis(price)}
			</>
		);
		unit = cycle === "monthly" ? "/ 1 month" : "/ 1 year";
		const foundingPrice = cycle === "monthly" ? plan.foundingPriceMonthly : plan.foundingPriceYearly;
		if (!plan.isSelfServe) pill = "Priced for your shop";
		else if (founding && foundingPrice != null) pill = `${ghs(foundingPrice)} for founding agents`;
		else if (cycle === "monthly" && plan.priceYearly > 0) pill = `${ghs(plan.priceYearly)} a year, 2 months free`;
		else if (cycle === "yearly" && plan.priceMonthly > 0)
			pill = `Save ${ghs(plan.priceMonthly * 12 - plan.priceYearly)} a year`;
	}

	// The plan's sizes, as ruled rows
	const rows: Array<[string, string]> = [
		isCommissionPlan(plan) ? ["GHS 0", "Monthly fee"] : [`${plan.commissionRate}%`, "Commission"],
		plan.includedOrders != null
			? [`${amount(plan.includedOrders)} a month`, "Orders included"]
			: ["Unlimited", "Orders"],
		[amount(plan.maxBranches), plan.maxBranches === 1 ? "Branch" : "Branches"],
		[amount(plan.maxClerksPerBranch), "Staff per branch"],
		[amount(plan.maxServices), "Services"],
	];

	// What the plan includes, as chips
	const chips = [
		plan.hasPaystackSubaccount && "Paystack payouts",
		plan.hasWhatsapp && "WhatsApp inbox",
		plan.maxBroadcastsPerMonth !== 0 && "Broadcasts",
		plan.hasCrm && "Customer list",
		plan.hasAnalyticsExport && "Reports export",
		plan.hasPrioritySupport && "Priority support",
	].filter(Boolean) as string[];

	// The button
	let action: { label: string; onClick?: () => void; href?: string; disabled?: boolean };
	if (!plan.isSelfServe) action = { label: "Talk to us", href: CONTACT_URL };
	else if (isCommissionPlan(plan)) {
		if (isCurrent && !current.isTrialing) action = { label: "Current plan", disabled: true };
		else if (current.isTrialing) action = { label: "Your plan after the trial", disabled: true };
		else if (current.subscription.cancelAtPeriodEnd)
			action = { label: "Starts when your plan ends", disabled: true };
		else action = { label: "Move to Starter", onClick: onPayAsYouGo };
	} else if (isCurrent && current.isTrialing)
		action = method === "once" ? { label: "Pay now, keep free days", onClick: onChoose } : { label: "On your free trial", disabled: true };
	else if (isCurrent && current.subscription.cancelAtPeriodEnd)
		action = method === "once" ? { label: `Pay for ${plan.name}`, onClick: onChoose } : { label: `Keep ${plan.name}`, onClick: onResume };
	else if (isCurrent && !current.paysByCard && method === "once")
		action = {
			label: current.subscription.status === "past_due" ? "Pay now" : `Pay for another ${cycle === "monthly" ? "month" : "year"}`,
			onClick: onChoose,
		};
	else if (isCurrent) action = { label: "Current plan", disabled: true };
	else action = { label: method === "once" ? `Pay for ${cycle === "monthly" ? "a month" : "a year"}` : "Choose plan", onClick: onChoose };

	const buttonClass = cn(
		"flex h-12 w-full items-center justify-center rounded-md text-[0.9375rem] font-bold uppercase tracking-wide transition-colors",
		action.disabled
			? t.isDark
				? "bg-gray-700/60 text-gray-400 cursor-default"
				: "bg-gray-100 text-gray-500 cursor-default"
			: "bg-amber-400 text-gray-900 hover:bg-amber-500 active:bg-amber-500",
	);

	return (
		<article
			className={cn(
				"font-display flex flex-col rounded-xl p-7",
				t.isDark
					? "bg-gray-800 ring-1 ring-gray-700"
					: "bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05),0_12px_32px_-16px_rgba(16,24,40,0.18)] ring-1 ring-gray-200/70",
				isCurrent && "ring-2 ring-amber-400",
			)}
		>
			<h4 className={cn("text-[1.625rem] font-bold leading-tight", t.text)}>{plan.name}</h4>
			<p className={cn("mt-2 text-[0.6875rem] font-semibold uppercase tracking-wider", t.textSecondary)}>
				{plan.tagline ?? " "}
			</p>

			<div className={cn("mt-6 border-t pt-6", t.borderSubtle)}>
				<p className={cn("flex items-baseline gap-1.5 whitespace-nowrap", t.text)}>
					{prefix && (
						<span className={cn("text-[0.6875rem] font-semibold uppercase", t.textSecondary)}>
							{prefix}
						</span>
					)}
					<span className="text-[2.5rem] font-bold leading-none tracking-tight">{figure}</span>
					<span className={cn("text-[0.6875rem] font-semibold uppercase", t.textSecondary)}>{unit}</span>
				</p>
				<div className="mt-3 h-8">
					{pill && <Pill tone={founding && pill.includes("founding") ? "green" : "violet"}>{pill}</Pill>}
				</div>
			</div>

			<dl className="mt-4">
				{rows.map(([value, label]) => (
					<div key={label} className={cn("flex items-baseline gap-2 border-t py-3", t.borderSubtle)}>
						<dt className="sr-only">{label}</dt>
						<dd className={cn("text-[0.9375rem] font-semibold", t.text)}>{value}</dd>
						<span className={cn("text-[0.625rem] font-semibold uppercase tracking-wider", t.textTertiary)}>
							{label}
						</span>
					</div>
				))}
			</dl>

			<div className="mt-3">
				{action.href ? (
					<a href={action.href} target="_blank" rel="noopener noreferrer" className={buttonClass}>
						{action.label}
					</a>
				) : (
					<button
						type="button"
						className={buttonClass}
						disabled={action.disabled || busy}
						onClick={action.onClick}
					>
						{busy ? "Opening payment…" : action.label}
					</button>
				)}
			</div>

			<ul className="mt-5 flex flex-wrap gap-1.5" aria-label={`${plan.name} includes`}>
				{chips.map((c) => (
					<li
						key={c}
						className={cn(
							"rounded px-2 py-1 text-[0.625rem] font-semibold uppercase tracking-wide",
							t.isDark ? "bg-gray-700 text-gray-300" : "bg-gray-100 text-gray-600",
						)}
					>
						{c}
					</li>
				))}
			</ul>
		</article>
	);
}

// ─── Bits ────────────────────────────────────────────────────────────

function Pill({ tone, children }: { tone: "violet" | "green" | "amber"; children: ReactNode }) {
	const t = useThemeClasses();
	const tones = {
		violet: t.isDark ? "bg-violet-500/15 text-violet-300" : "bg-violet-50 text-violet-700",
		green: t.isDark ? "bg-emerald-500/15 text-emerald-300" : "bg-emerald-50 text-emerald-700",
		amber: t.isDark ? "bg-amber-500/15 text-amber-300" : "bg-amber-50 text-amber-800",
	}[tone];
	return (
		<span className={cn("inline-flex items-center rounded-md px-2.5 py-1 text-sm font-semibold", tones)}>
			{children}
		</span>
	);
}

function errorMessage(e: unknown, fallback: string): string {
	const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
	return msg || fallback;
}

// ─── Receipts ────────────────────────────────────────────────────────

function Payments({ payments }: { payments: PlanPayment[] }) {
	const t = useThemeClasses();
	if (payments.length === 0) return null;
	return (
		<div>
			<h3 className={cn("mb-3 text-lg font-semibold", t.text)}>Payments</h3>
			<div className={cn("overflow-x-auto rounded-xl", t.isDark ? "ring-1 ring-gray-700" : "ring-1 ring-gray-200")}>
				<table className="w-full text-sm">
					<thead className={cn("text-left", t.isDark ? "bg-gray-800 text-gray-400" : "bg-gray-50 text-gray-500")}>
						<tr>
							<th className="px-4 py-2.5 font-medium">Date</th>
							<th className="px-4 py-2.5 font-medium">Plan</th>
							<th className="px-4 py-2.5 font-medium">Covers until</th>
							<th className="px-4 py-2.5 text-right font-medium">Amount</th>
							<th className="px-4 py-2.5 font-medium">Paid by</th>
							<th className="px-4 py-2.5 font-medium">Invoice</th>
						</tr>
					</thead>
					<tbody className={cn("divide-y", t.isDark ? "divide-gray-700" : "divide-gray-100")}>
						{payments.map((p) => (
							<tr key={p.reference} className={t.text}>
								<td className="whitespace-nowrap px-4 py-2.5">{day(p.paidAt)}</td>
								<td className="px-4 py-2.5">{p.planName}</td>
								<td className="whitespace-nowrap px-4 py-2.5">{p.periodEnd ? day(p.periodEnd) : "—"}</td>
								<td className="whitespace-nowrap px-4 py-2.5 text-right font-medium tabular-nums">{ghs(p.amount)}</td>
								<td className="whitespace-nowrap px-4 py-2.5">{p.method ? METHOD_LABEL[p.method] : "Card"}</td>
								<td className="whitespace-nowrap px-4 py-2.5">
									{p.invoiceNumber ? (
										<Link
											to={`/app/settings/billing/invoices/${encodeURIComponent(p.invoiceNumber)}`}
											className="font-mono text-xs font-semibold text-amber-600 hover:underline"
										>
											{p.invoiceNumber}
										</Link>
									) : (
										<span className={cn("font-mono text-xs", t.textTertiary)}>{p.reference}</span>
									)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}
