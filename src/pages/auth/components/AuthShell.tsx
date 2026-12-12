import type { ReactNode } from "react";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import { Check, MessageCircle, ShoppingBag, Tag, TrendingUp, Wallet } from "../../../components/icons";
import logoIcon from "../../../assets/images/logoIcon.png";
import printArt from "../../../assets/illustrations/print.svg";
import printArtDark from "../../../assets/illustrations/print-dark.svg";
import documentsArt from "../../../assets/illustrations/documents.svg";
import documentsArtDark from "../../../assets/illustrations/documents-dark.svg";
import deliveredArt from "../../../assets/illustrations/delivered.svg";
import deliveredArtDark from "../../../assets/illustrations/delivered-dark.svg";

/**
 * The frame for signing in and signing up to the shop dashboard.
 *
 * The form sits on the left, on plain white, with the logo above it and
 * the legal links below. On large screens the right side shows the
 * dashboard at work: a new order, today's sales and a payout, drawn in
 * code with sample figures, then what the dashboard does, then the same
 * amber illustrations that run along the customer app's sign-in pages.
 */
export default function AuthShell({
	mode,
	children,
}: {
	mode: "login" | "register";
	children: ReactNode;
}) {
	const t = useThemeClasses();
	const year = new Date().getFullYear();

	return (
		<div className={cn("min-h-dvh flex", t.isDark ? "bg-gray-900" : "bg-white")}>
			{/* The form */}
			<div className="flex w-full flex-col px-6 sm:px-10 lg:w-[54%] lg:px-16 xl:px-24">
				<header className="flex h-20 items-center justify-between">
					<Brand />
					<a
						href="https://printdecore.com/en-gh/contact"
						target="_blank"
						rel="noopener noreferrer"
						className={cn("text-sm font-medium", t.textSecondary, "hover:underline")}
					>
						Need help?
					</a>
				</header>

				<main className="flex flex-1 items-center py-10">
					<div className="auth-rise mx-auto w-full max-w-[26rem]">{children}</div>
				</main>

				{/* On phones, a strip of the customer app's pictures */}
				<div className="relative -mx-6 mt-4 h-28 overflow-hidden sm:-mx-10 lg:hidden" aria-hidden>
					<div className={cn("absolute inset-x-0 bottom-0 h-4", t.isDark ? "bg-amber-400/10" : "bg-amber-100")} />
					<img src={t.isDark ? documentsArtDark : documentsArt} alt="" className="absolute bottom-1 left-[-8%] h-[78%] w-auto max-w-none" />
					<img src={t.isDark ? printArtDark : printArt} alt="" className="absolute bottom-1 left-1/2 h-full w-auto max-w-none -translate-x-1/2" />
					<img src={t.isDark ? deliveredArtDark : deliveredArt} alt="" className="absolute bottom-1 right-[-8%] h-[82%] w-auto max-w-none" />
				</div>

				<footer className={cn("flex flex-wrap items-center gap-x-5 gap-y-2 py-6 text-xs", t.textTertiary)}>
					<span>© {year} Printdecore</span>
					<a href="https://printdecore.com/en-gh/terms" target="_blank" rel="noopener noreferrer" className="hover:underline">
						Terms
					</a>
					<a href="https://printdecore.com/en-gh/privacy" target="_blank" rel="noopener noreferrer" className="hover:underline">
						Privacy
					</a>
				</footer>
			</div>

			{/* The dashboard at work */}
			<aside
				aria-hidden
				className={cn(
					"relative hidden overflow-hidden lg:flex lg:w-[46%] lg:flex-col",
					t.isDark ? "bg-[#1b1810]" : "bg-[#FFF6DC]",
				)}
			>
				<div className="relative z-10 px-12 pt-16 xl:px-16">
					<h2 className={cn("max-w-md text-[2.5rem] font-bold leading-[1.08] tracking-tight", t.isDark ? "text-white" : "text-gray-900")}>
						{mode === "login" ? "Every order, price and payout in one place" : "Bring your print shop online"}
					</h2>
					<p className={cn("mt-4 max-w-md text-[1.0625rem] leading-relaxed", t.isDark ? "text-gray-300" : "text-gray-700")}>
						{mode === "login"
							? "Orders from the Printdecore app, the website and your WhatsApp inbox land here, ready to print."
							: "List what you print, set your own prices and get paid through Paystack. Free to join."}
					</p>
				</div>

				<ProductPreview dark={t.isDark} />

				<ul className="relative z-10 mt-8 space-y-3 px-12 xl:px-16">
					{[
						{ icon: ShoppingBag, text: "Orders from the app, the website and WhatsApp" },
						{ icon: Tag, text: "Your own prices, quoted to customers instantly" },
						{ icon: Wallet, text: "Payouts to your bank or MoMo through Paystack" },
					].map(({ icon: Icon, text }) => (
						<li key={text} className={cn("flex items-center gap-3 text-[0.9375rem]", t.isDark ? "text-gray-200" : "text-gray-800")}>
							<span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", t.isDark ? "bg-amber-400/15 text-amber-300" : "bg-white text-amber-600 shadow-sm")}>
								<Icon size={16} />
							</span>
							{text}
						</li>
					))}
				</ul>

				{/* The customer app's amber pictures, along the foot */}
				<div className="relative mt-auto h-44 xl:h-52">
					<div className={cn("absolute inset-x-0 bottom-0 h-6", t.isDark ? "bg-amber-400/10" : "bg-amber-200/60")} />
					{[
						{ light: documentsArt, dark: documentsArtDark, slot: "left-[-6%] h-[70%]" },
						{ light: printArt, dark: printArtDark, slot: "left-1/2 -translate-x-1/2 h-full z-10" },
						{ light: deliveredArt, dark: deliveredArtDark, slot: "right-[-6%] h-[78%]" },
					].map((a, i) => (
						<img
							key={i}
							src={t.isDark ? a.dark : a.light}
							alt=""
							draggable={false}
							className={cn("auth-rise absolute bottom-2 w-auto max-w-none", a.slot)}
							style={{ animationDelay: `${120 + Math.abs(i - 1) * 90}ms` }}
						/>
					))}
				</div>
			</aside>
		</div>
	);
}

/** The printer mark, the name, and what this app is */
function Brand() {
	const t = useThemeClasses();
	return (
		<div className="flex items-center gap-2.5">
			<img src={logoIcon} alt="" className={cn("h-8 w-8", t.isDark && "rounded-lg bg-white p-1")} />
			<span className={cn("text-lg font-bold tracking-tight", t.text)}>Printdecore</span>
			<span
				className={cn(
					"hidden rounded-md px-2 py-0.5 text-xs font-semibold sm:inline",
					t.isDark ? "bg-gray-800 text-gray-300" : "bg-gray-100 text-gray-600",
				)}
			>
				Shop dashboard
			</span>
		</div>
	);
}

/**
 * A slice of the dashboard, with sample figures: a new paid order, today's
 * sales with a small bar chart, and a payout on its way
 */
function ProductPreview({ dark }: { dark: boolean }) {
	const card = dark
		? "bg-gray-900/90 ring-1 ring-white/10 text-gray-100"
		: "bg-white ring-1 ring-black/5 text-gray-900 shadow-[0_24px_48px_-24px_rgba(60,40,0,0.35)]";
	const muted = dark ? "text-gray-400" : "text-gray-500";
	const bars = [34, 52, 41, 66, 58, 80, 72];

	return (
		<div className="relative z-10 mt-10 h-[17.5rem] px-12 xl:px-16">
			{/* New order */}
			<div className={cn("auth-float absolute left-12 top-6 w-[20rem] rounded-2xl p-5 xl:left-16", card)}>
				<div className="flex items-center justify-between">
					<span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600">
						<span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
						New order
					</span>
					<span className={cn("text-xs", muted)}>Just now</span>
				</div>
				<div className="mt-3 flex items-center gap-3">
					<span className="grid h-10 w-10 place-items-center rounded-full bg-amber-100 text-sm font-bold text-amber-800">AK</span>
					<div className="min-w-0">
						<p className="truncate text-[0.9375rem] font-semibold">Business cards</p>
						<p className={cn("truncate text-xs", muted)}>200, matte, both sides</p>
					</div>
					<span className="ml-auto whitespace-nowrap text-[0.9375rem] font-bold">GHS 180</span>
				</div>
				<div className="mt-4 flex items-center gap-2">
					<span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
						<Check size={12} /> Paid
					</span>
					<span className="ml-auto rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-gray-900">Accept</span>
				</div>
			</div>

			{/* Today */}
			<div className={cn("absolute right-10 top-0 w-[13.5rem] rounded-2xl p-4 xl:right-14", card)}>
				<div className={cn("flex items-center gap-1.5 text-xs", muted)}>
					<TrendingUp size={13} /> Today
				</div>
				<p className="mt-1 text-2xl font-bold tracking-tight">GHS 2,340</p>
				<p className={cn("text-xs", muted)}>18 orders</p>
				<div className="mt-3 flex h-12 items-end gap-1.5">
					{bars.map((h, i) => (
						<span
							key={i}
							className={cn("flex-1 rounded-sm", i === bars.length - 1 ? "bg-amber-400" : dark ? "bg-white/15" : "bg-amber-100")}
							style={{ height: `${h}%` }}
						/>
					))}
				</div>
			</div>

			{/* Payout */}
			<div className={cn("absolute bottom-0 right-10 flex w-[16rem] items-center gap-3 rounded-2xl p-3.5 xl:right-14", card)}>
				<span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
					<Wallet size={18} />
				</span>
				<div className="min-w-0">
					<p className="text-sm font-semibold">Payout on its way</p>
					<p className={cn("truncate text-xs", muted)}>GHS 1,920 to MTN MoMo</p>
				</div>
			</div>

			{/* A WhatsApp message, small */}
			<div className={cn("absolute bottom-2 left-12 flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-3.5 xl:left-16", card)}>
				<span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-white">
					<MessageCircle size={13} />
				</span>
				<span className="text-xs font-medium">“Can you do 50 A3 posters?”</span>
			</div>
		</div>
	);
}
