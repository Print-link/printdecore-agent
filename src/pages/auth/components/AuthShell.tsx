import type { ReactNode } from "react";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import logoIcon from "../../../assets/images/logoIcon.png";
import signInArt from "../../../assets/auth-art/sign-in.svg";
import signUpArt from "../../../assets/auth-art/sign-up.svg";
import verifyArt from "../../../assets/auth-art/verify.svg";

export type AuthScene = "sign-in" | "sign-up" | "verify";

/** One illustration and one line for each step. The pictures are unDraw (MIT). */
const SCENES: Record<AuthScene, { art: string; title: string; text: string }> = {
	"sign-in": {
		art: signInArt,
		title: "Run your print shop from one dashboard",
		text: "Orders from the app, the website and WhatsApp, with your prices, quotes and payouts beside them.",
	},
	"sign-up": {
		art: signUpArt,
		title: "Bring your print shop online",
		text: "Customers across Ghana, Nigeria, South Africa and Kenya find you, order and pay on Printdecore.",
	},
	verify: {
		art: verifyArt,
		title: "One step to keep your shop secure",
		text: "We confirm your email before the account opens, so only you can sign in to your shop.",
	},
};

/**
 * The frame for signing in and signing up to the shop dashboard. The
 * form sits on the left with the logo and the legal links; on large
 * screens the right side shows an illustration for the current step.
 */
export default function AuthShell({
	scene,
	children,
	below,
}: {
	scene: AuthScene;
	children: ReactNode;
	below?: ReactNode;
}) {
	const t = useThemeClasses();
	const year = new Date().getFullYear();
	const current = SCENES[scene];

	return (
		<div className={cn("flex min-h-dvh", t.isDark ? "bg-gray-950" : "bg-white")}>
			<div className="flex w-full flex-col px-6 sm:px-12 lg:w-1/2 xl:px-20">
				<header className="flex h-20 items-center">
					<a href="https://printdecore.com" className="flex items-center gap-2.5">
						<img src={logoIcon} alt="" className={cn("h-8 w-8", t.isDark && "rounded-md bg-white p-1")} />
						<span className={cn("text-xl font-bold tracking-tight", t.isDark ? "text-white" : "text-gray-900")}>
							Printdecore
						</span>
					</a>
				</header>

				<main className="flex flex-1 flex-col justify-center py-8">
					<div className="mx-auto w-full max-w-[24rem]">
						{/* Phones and tablets get the picture above the form */}
						<img
							key={scene}
							src={current.art}
							alt=""
							className="auth-art-in mx-auto mb-8 h-36 w-auto lg:hidden"
							draggable={false}
						/>
						{children}
						{below && (
							<div className={cn("mt-8 text-sm", t.isDark ? "text-gray-400" : "text-gray-600")}>{below}</div>
						)}
					</div>
				</main>

				<footer className={cn("flex flex-wrap items-center gap-x-6 gap-y-2 py-6 text-xs", "text-gray-500")}>
					<span>© {year} Printdecore</span>
					<a href="https://printdecore.com/en-gh/terms" target="_blank" rel="noopener noreferrer" className="hover:underline">
						Terms
					</a>
					<a href="https://printdecore.com/en-gh/privacy" target="_blank" rel="noopener noreferrer" className="hover:underline">
						Privacy
					</a>
					<a href="https://printdecore.com/en-gh/contact" target="_blank" rel="noopener noreferrer" className="hover:underline">
						Help
					</a>
				</footer>
			</div>

			<aside aria-hidden className="hidden p-3 lg:block lg:w-1/2">
				<div
					className={cn(
						"flex h-full flex-col items-center justify-center rounded-2xl px-12 xl:px-20",
						t.isDark ? "bg-gray-900" : "bg-[#EEF1F5]",
					)}
				>
					<div key={scene} className="auth-art-in w-full max-w-[32rem]">
						<div className={cn("rounded-xl p-8 xl:p-10", t.isDark ? "bg-gray-100" : "bg-white")}>
							<img src={current.art} alt="" className="mx-auto h-auto w-full max-h-[22rem]" draggable={false} />
						</div>
						<h2 className={cn("mt-10 text-2xl font-semibold", t.isDark ? "text-white" : "text-gray-900")}>
							{current.title}
						</h2>
						<p className={cn("mt-2 text-[0.9375rem] leading-relaxed", t.isDark ? "text-gray-400" : "text-gray-600")}>
							{current.text}
						</p>
					</div>
				</div>
			</aside>
		</div>
	);
}
