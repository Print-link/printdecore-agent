import { useHideAmounts } from "../../stores/hideAmountsStore";
import { Eye, EyeOff } from "../icons";
import { useThemeClasses } from "../../lib/theme";
import { cn } from "../../lib/utils";

/** The eye beside a total. One tap hides or shows the amounts on every dashboard. */
export function HideAmountsButton({ className }: { className?: string }) {
  const t = useThemeClasses();
  const { hidden, toggle } = useHideAmounts();
  const label = hidden ? "Show amounts" : "Hide amounts";
  const Icon = hidden ? EyeOff : Eye;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={cn("inline-flex items-center justify-center rounded-lg p-2", t.textSecondary, t.isDark ? "hover:bg-gray-700" : "hover:bg-gray-100", className)}
    >
      <Icon size={20} />
    </button>
  );
}
