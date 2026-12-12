import type { ReactNode } from "react";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import logoIcon from "../../../assets/images/logoIcon.png";

/**
 * The frame for signing in and signing up to the shop dashboard:
 * the logo, one bordered panel holding the form, a line under it to
 * switch between signing in and signing up, and the legal links.
 */
export default function AuthShell({
	children,
	below,
}: {
	children: ReactNode;
	below?: ReactNode;
}) {
	const t = useThemeClasses();
	const year = new Date().getFullYear();

	return (
		<div className={cn("flex min-h-dvh flex-col", t.isDark ? "bg-gray-950" : "bg-gray-50")}>
			<main className="flex flex-1 flex-col items-center px-4 pt-14 pb-10 sm:pt-20">
				<a href="https://printdecore.com" className="mb-8 flex items-center gap-2.5">
					<img src={logoIcon} alt="" className={cn("h-8 w-8", t.isDark && "rounded-md bg-white p-1")} />
					<span className={cn("text-xl font-bold tracking-tight", t.isDark ? "text-white" : "text-gray-900")}>
						Printdecore
					</span>
				</a>

				<div
					className={cn(
						"w-full max-w-[25rem] rounded-lg border px-6 py-8 sm:px-10 sm:py-10",
						t.isDark ? "border-gray-800 bg-gray-900" : "border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]",
					)}
				>
					{children}
				</div>

				{below && <div className={cn("mt-6 text-sm", t.isDark ? "text-gray-400" : "text-gray-600")}>{below}</div>}
			</main>

			<footer
				className={cn(
					"flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4 pb-8 text-xs",
					t.isDark ? "text-gray-500" : "text-gray-500",
				)}
			>
				<span>© {year} Printdecore</span>
				<a href="https://printdecore.com/en-gh/terms" target="_blank" rel="noopener noreferrer" className="hover:text-gray-700 hover:underline">
					Terms
				</a>
				<a href="https://printdecore.com/en-gh/privacy" target="_blank" rel="noopener noreferrer" className="hover:text-gray-700 hover:underline">
					Privacy
				</a>
				<a href="https://printdecore.com/en-gh/contact" target="_blank" rel="noopener noreferrer" className="hover:text-gray-700 hover:underline">
					Help
				</a>
			</footer>
		</div>
	);
}
