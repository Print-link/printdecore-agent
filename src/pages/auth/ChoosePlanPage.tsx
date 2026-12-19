/**
 * Choose a plan
 *
 * The step after signing up. A new shop owner picks Pay as you go, Basic
 * or Pro before the dashboard opens; until they do, signing in brings
 * them back here. Pay as you go starts at once. Basic and Pro start as a
 * free trial of that plan, with no card: one month for founding shops.
 * Enterprise is agreed per shop, so it is a link to talk to us.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	subscriptionApi,
	withPlanDefaults,
	NO_FOUNDING,
	type FoundingStatus,
	type Plan,
	type PlanSlug,
} from "../../services/api/subscriptions";
import { useAuthStore } from "../../stores/authStore";
import { useToast } from "../../contexts/ToastContext";
import { useThemeClasses } from "../../lib/theme";
import { cn } from "../../lib/utils";
import { Spinner } from "../../components/icons";
import logoIcon from "../../assets/images/logoIcon.png";

const CONTACT_URL = "https://printdecore.com/en-gh/contact";
const ON_OFFER: PlanSlug[] = ["starter", "growth", "enterprise"];

const cedis = (pesewas: number) => (pesewas / 100).toLocaleString("en-GH", { maximumFractionDigits: 2 });
const count = (n: number) => (n < 0 ? "Unlimited" : n.toLocaleString("en-GH"));
const months = (n: number) => (n === 1 ? "1 month" : `${n} months`);

export default function ChoosePlanPage() {
	const t = useThemeClasses();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { error: showError } = useToast();
	const user = useAuthStore((s) => s.user);
	const logout = useAuthStore((s) => s.logout);

	const plansQuery = useQuery({ queryKey: ["billingPlans"], queryFn: subscriptionApi.getPlans, staleTime: 10 * 60_000 });
	const currentQuery = useQuery({ queryKey: ["billingCurrent"], queryFn: subscriptionApi.getCurrent });

	// The plan being confirmed, and (once it has started) its details
	const [pending, setPending] = useState<Plan | null>(null);
	const [started, setStarted] = useState<{ plan: Plan; trialEndsAt: string | null } | null>(null);

	const choose = useMutation({
		mutationFn: (plan: Plan) => subscriptionApi.choose(plan.slug),
		// Stay on this page: the shop opens its dashboard from the "started" step
		onSuccess: (sub, plan) => setStarted({ plan, trialEndsAt: sub.trialEndsAt }),
		onError: (e: unknown) => {
			const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
			showError(msg || "We couldn't start your plan. Try again.");
			setPending(null);
		},
	});

	const openDashboard = async () => {
		// The gate reads this answer, so refresh it before leaving
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: ["billingCurrent"] }),
			queryClient.invalidateQueries({ queryKey: ["planAccess"] }),
		]);
		navigate("/app/home", { replace: true });
	};

	const loading = plansQuery.isLoading || currentQuery.isLoading;
	// Already has a plan (or the backend doesn't ask for one): go to the dashboard
	if (!loading && !started && !choose.isPending && currentQuery.data && currentQuery.data.needsPlan !== true) {
		return <Navigate to="/app/home" replace />;
	}

	const founding = currentQuery.data?.founding ?? NO_FOUNDING;
	const plans = (plansQuery.data ?? [])
		.map(withPlanDefaults)
		.filter((p) => ON_OFFER.includes(p.slug))
		.sort((a, b) => a.sortOrder - b.sortOrder);

	return (
		<div className={cn("min-h-dvh", t.isDark ? "bg-gray-950" : "bg-gray-50")}>
			<header
				className={cn(
					"border-b",
					t.isDark ? "border-gray-800 bg-gray-950" : "border-gray-200 bg-white",
				)}
			>
				<div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
					<div className="flex items-center gap-2.5">
						<img src={logoIcon} alt="" className={cn("h-7 w-7", t.isDark && "rounded-md bg-white p-0.5")} />
						<span className={cn("text-lg font-bold tracking-tight", t.text)}>Printdecore</span>
					</div>
					<div className="flex items-center gap-4 text-sm">
						{user?.email && <span className={cn("hidden sm:inline", t.textSecondary)}>{user.email}</span>}
						<button
							type="button"
							onClick={async () => {
								await logout();
								navigate("/login", { replace: true });
							}}
							className={cn("font-medium hover:underline", t.text)}
						>
							Sign out
						</button>
					</div>
				</div>
			</header>

			<main className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
				<div className="mx-auto max-w-2xl text-center">
					<h1 className={cn("text-3xl font-semibold", t.text)}>Choose a plan for your shop</h1>
					<p className={cn("mt-3 text-[0.9375rem] leading-relaxed", t.textSecondary)}>
						Your plan sets what your dashboard can do: branches, staff, services and tools. You can change it at any
						time from Settings, then Billing.
					</p>
				</div>

				{founding.isFoundingAgent && (
					<p
						className={cn(
							"mx-auto mt-8 max-w-2xl rounded-md border px-4 py-3 text-center text-sm",
							t.isDark ? "border-amber-500/30 bg-amber-500/10 text-amber-200" : "border-amber-200 bg-amber-50 text-amber-900",
						)}
					>
						As one of our first shops, you get Growth or Enterprise free for {months(founding.freeMonths ?? 1)}, then founding prices for a year.
					</p>
				)}

				{loading ? (
					<div className="flex justify-center py-24">
						<Spinner size="lg" />
					</div>
				) : (
					<div className="mt-10 grid gap-6 lg:grid-cols-3">
						{plans.map((plan) => (
							<PlanOption
								key={plan.id}
								plan={plan}
								foundingPrices={founding.foundingPricesActive}
								trialMonths={founding.isFoundingAgent ? founding.freeMonths ?? 1 : null}
								recommended={plan.slug === "growth"}
								onChoose={() => setPending(plan)}
							/>
						))}
					</div>
				)}

				<p className={cn("mt-10 text-center text-sm", t.textSecondary)}>
					Need terms agreed for your business?{" "}
					<a
						href={CONTACT_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={cn("font-medium hover:underline", t.isDark ? "text-amber-400" : "text-amber-700")}
					>
						Talk to us
					</a>
				</p>
			</main>

			{pending && (
				<ConfirmPlanDialog
					plan={pending}
					founding={founding}
					email={user?.email}
					busy={choose.isPending}
					started={started}
					onConfirm={() => choose.mutate(pending)}
					onCancel={() => setPending(null)}
					onOpenDashboard={openDashboard}
				/>
			)}
		</div>
	);
}

function PlanOption({
	plan,
	foundingPrices,
	trialMonths,
	recommended,
	onChoose,
}: {
	plan: Plan;
	foundingPrices: boolean;
	trialMonths: number | null;
	recommended: boolean;
	onChoose: () => void;
}) {
	const t = useThemeClasses();
	const payAsYouGo = plan.slug === "starter";

	// Today's price is GHS 0 on every plan; what follows is shown under it
	const zero = (
		<>
			<span className="text-[2.75rem] font-semibold leading-none tracking-tight">GHS 0</span>
			<span className={cn("ml-2 text-sm", t.textSecondary)}>
				{payAsYouGo ? "a month" : trialMonths ? `for ${months(trialMonths)}` : "during your trial"}
			</span>
		</>
	);
	let then: ReactNode;
	let terms: string;
	if (payAsYouGo) {
		const rate = foundingPrices && plan.foundingCommissionRate != null ? plan.foundingCommissionRate : plan.commissionRate;
		then = (
			<>
				Then <span className={cn("font-semibold", t.text)}>{rate}%</span> per paid order
				{rate !== plan.commissionRate && (
					<>
						{" "}
						<s>{plan.commissionRate}%</s>
					</>
				)}
			</>
		);
		terms = "No monthly fee, ever. You pay only when a customer's order is paid.";
	} else {
		const monthly = foundingPrices && plan.foundingPriceMonthly != null ? plan.foundingPriceMonthly : plan.priceMonthly;
		then = (
			<>
				Then <span className={cn("font-semibold", t.text)}>GHS {cedis(monthly)}</span> a month
				{monthly !== plan.priceMonthly && (
					<>
						{" "}
						<s>GHS {cedis(plan.priceMonthly)}</s>
					</>
				)}
			</>
		);
		terms = "Nothing to pay today and no card needed. When the trial ends, you decide whether to keep it.";
	}

	const includes = [
		plan.includedOrders != null ? `${count(plan.includedOrders)} orders a month included` : "Unlimited orders",
		`${count(plan.maxBranches)} ${plan.maxBranches === 1 ? "branch" : "branches"}`,
		`${count(plan.maxClerksPerBranch)} staff per branch`,
		`${count(plan.maxServices)} services`,
		plan.hasPaystackSubaccount && "Payouts through Paystack",
		plan.hasWhatsapp && "WhatsApp inbox",
		plan.maxBroadcastsPerMonth !== 0 && "Broadcasts to customers",
		plan.hasCrm && "Customer list",
		plan.hasAnalyticsExport && "Reports export",
		plan.hasPrioritySupport && "Priority support",
	].filter(Boolean) as string[];

	return (
		<section
			aria-labelledby={`plan-${plan.slug}`}
			className={cn(
				"relative flex flex-col rounded-lg border p-7",
				t.isDark ? "bg-gray-900" : "bg-white",
				recommended
					? "border-amber-400 ring-1 ring-amber-400"
					: t.isDark
						? "border-gray-800"
						: "border-gray-200",
			)}
		>
			{recommended && (
				<span className="absolute -top-3 left-7 rounded bg-amber-400 px-2 py-0.5 text-xs font-semibold text-gray-900">
					Recommended
				</span>
			)}
			<h2 id={`plan-${plan.slug}`} className={cn("text-lg font-semibold", t.text)}>
				{plan.name}
			</h2>
			{plan.tagline && <p className={cn("mt-1 text-sm", t.textSecondary)}>{plan.tagline}</p>}

			<p className={cn("mt-6 flex items-baseline", t.text)}>{zero}</p>
			<p className={cn("mt-2 text-sm", t.textSecondary)}>{then}</p>
			<p className={cn("mt-4 min-h-[4.25rem] text-sm leading-relaxed", t.textSecondary)}>{terms}</p>

			<button
				type="button"
				onClick={onChoose}
				className={cn(
					"mt-6 flex h-10 w-full items-center justify-center rounded-md text-sm font-semibold transition-colors",
					recommended
						? "bg-amber-400 text-gray-900 hover:bg-amber-500"
						: t.isDark
							? "border border-gray-700 text-gray-100 hover:bg-gray-800"
							: "border border-gray-300 text-gray-900 hover:bg-gray-50",
				)}
			>
				{payAsYouGo ? "Start for free" : `Start ${trialMonths ? months(trialMonths) : "trial"} free`}
			</button>

			<ul className={cn("mt-7 space-y-3 border-t pt-6 text-sm", t.isDark ? "border-gray-800" : "border-gray-100")}>
				{includes.map((item) => (
					<li key={item} className={cn("flex items-start gap-2.5", t.textSecondary)}>
						<svg viewBox="0 0 16 16" aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-amber-500">
							<path
								d="M3.5 8.5l3 3 6-7"
								fill="none"
								stroke="currentColor"
								strokeWidth="1.75"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</svg>
						{item}
					</li>
				))}
			</ul>
		</section>
	);
}

/**
 * Asks the shop owner to confirm before anything starts, then shows what
 * started, with the button that opens the dashboard. It does not close on a
 * click outside, and the "started" step has no way out but the button.
 */
function ConfirmPlanDialog({
	plan,
	founding,
	email,
	busy,
	started,
	onConfirm,
	onCancel,
	onOpenDashboard,
}: {
	plan: Plan;
	founding: FoundingStatus;
	email?: string;
	busy: boolean;
	started: { plan: Plan; trialEndsAt: string | null } | null;
	onConfirm: () => void;
	onCancel: () => void;
	onOpenDashboard: () => void;
}) {
	const t = useThemeClasses();
	const [opening, setOpening] = useState(false);
	const primary = useRef<HTMLButtonElement>(null);
	const payAsYouGo = plan.slug === "starter";
	const trialMonths = founding.isFoundingAgent ? founding.freeMonths ?? 1 : null;

	useEffect(() => {
		primary.current?.focus();
	}, [started]);

	useEffect(() => {
		if (started || busy) return;
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [started, busy, onCancel]);

	const rows: { label: string; value: string }[] = [{ label: "Plan", value: plan.name }];
	if (payAsYouGo) {
		const rate =
			founding.foundingPricesActive && plan.foundingCommissionRate != null ? plan.foundingCommissionRate : plan.commissionRate;
		rows.push(
			{ label: "Monthly fee", value: "GHS 0" },
			{ label: "Per paid order", value: `${rate}%` },
			{ label: "Card", value: "Not needed" },
		);
	} else {
		const monthly =
			founding.foundingPricesActive && plan.foundingPriceMonthly != null ? plan.foundingPriceMonthly : plan.priceMonthly;
		const until = started?.trialEndsAt
			? new Date(started.trialEndsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
			: null;
		rows.push(
			{ label: "Today", value: "GHS 0" },
			until
				? { label: "Free until", value: until }
				: { label: "Free for", value: trialMonths ? months(trialMonths) : "your trial period" },
			{ label: "Then", value: `GHS ${cedis(monthly)} a month` },
			{ label: "Card", value: "Not needed" },
		);
	}

	const title = started
		? payAsYouGo
			? "You're on Pay as you go"
			: `Your free trial of ${plan.name} has started`
		: payAsYouGo
			? "Start with Pay as you go?"
			: `Start your free trial of ${plan.name}?`;

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
			<div
				role="dialog"
				aria-modal="true"
				aria-labelledby="confirm-plan-title"
				className={cn("w-full max-w-md rounded-lg p-7 shadow-xl", t.isDark ? "bg-gray-900" : "bg-white")}
			>
				{started && (
					<span className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
						<svg viewBox="0 0 16 16" aria-hidden className="h-5 w-5">
							<path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
						</svg>
					</span>
				)}
				<h2 id="confirm-plan-title" className={cn("text-xl font-semibold", t.text)}>
					{title}
				</h2>
				<p className={cn("mt-1.5 text-sm", t.textSecondary)}>
					{started
						? email
							? `We're sending a confirmation to ${email}.`
							: "We're sending you a confirmation email."
						: "Check the details, then confirm. You won't be asked for a card."}
				</p>

				<dl className={cn("mt-6 divide-y rounded-md border text-sm", t.isDark ? "divide-gray-800 border-gray-800" : "divide-gray-100 border-gray-200")}>
					{rows.map((r) => (
						<div key={r.label} className="flex justify-between gap-4 px-4 py-3">
							<dt className={t.textSecondary}>{r.label}</dt>
							<dd className={cn("text-right font-semibold", t.text)}>{r.value}</dd>
						</div>
					))}
				</dl>

				{!started && !payAsYouGo && (
					<p className={cn("mt-4 text-sm leading-relaxed", t.textSecondary)}>
						Nothing is charged automatically. When the trial ends, you decide whether to keep the plan.
					</p>
				)}

				<div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
					{started ? (
						<button
							ref={primary}
							type="button"
							disabled={opening}
							onClick={() => {
								setOpening(true);
								onOpenDashboard();
							}}
							className="flex h-10 items-center justify-center rounded-md bg-amber-400 px-5 text-sm font-semibold text-gray-900 hover:bg-amber-500 disabled:bg-amber-300"
						>
							{opening ? "Opening…" : "Go to my dashboard"}
						</button>
					) : (
						<>
							<button
								type="button"
								onClick={onCancel}
								disabled={busy}
								className={cn(
									"h-10 rounded-md border px-5 text-sm font-semibold disabled:opacity-60",
									t.isDark ? "border-gray-700 text-gray-100 hover:bg-gray-800" : "border-gray-300 text-gray-900 hover:bg-gray-50",
								)}
							>
								Back to plans
							</button>
							<button
								ref={primary}
								type="button"
								onClick={onConfirm}
								disabled={busy}
								className="flex h-10 items-center justify-center gap-2 rounded-md bg-amber-400 px-5 text-sm font-semibold text-gray-900 hover:bg-amber-500 disabled:bg-amber-300"
							>
								{busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
								{busy ? "Starting…" : payAsYouGo ? "Confirm and start" : "Confirm free trial"}
							</button>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
