import { useNavigate } from "react-router-dom";
import { useMyBranches } from "../../hooks/useBranchScope";
import { useShopPromos } from "../../hooks/useShopPromos";
import { useThemeClasses } from "../../lib/theme";
import { cn } from "../../lib/utils";
import { Tag, X } from "../icons";
import { Button } from "../ui";

/** Tells a manager about a discount Printdecore just set up for them, until they open or close it */
export function NewPromoAlert() {
  const t = useThemeClasses();
  const navigate = useNavigate();
  const { data: branches = [] } = useMyBranches();
  const { unseen, markSeen } = useShopPromos();
  if (!unseen.length) return null;

  const [first] = unseen;
  const many = unseen.length > 1;
  return (
    <section
      role="status"
      className={cn(
        "relative flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border py-4 pl-5 pr-12",
        t.isDark ? "bg-amber-950/20 border-amber-800/40" : "bg-amber-50/70 border-amber-200",
      )}
    >
      <Tag size={28} className={cn("shrink-0", t.isDark ? "text-amber-300" : "text-amber-600")} />
      <div className="min-w-[10rem] flex-1">
        <p className={cn("text-sm font-semibold", t.text)}>{many ? `You have ${unseen.length} new discounts` : "You have a new discount"}</p>
        <p className={cn("mt-0.5 text-sm break-words", t.textSecondary)}>
          {many ? (
            "Printdecore pays for them. Download the designs to print or share."
          ) : (
            <>
              <span className={cn("font-semibold", t.text)}>{first.code}</span>
              {` · ${first.offer}${branches.length > 1 ? ` · ${first.branchName}` : ""}`}
            </>
          )}
        </p>
      </div>
      <Button size="sm" onClick={() => navigate("/app/marketing/promos")}>
        {many ? "View promos" : "View promo"}
      </Button>
      <button type="button" aria-label="Close" onClick={markSeen} className={cn("absolute right-2 top-2 rounded-lg p-2", t.textTertiary, t.isDark ? "hover:bg-gray-700/40" : "hover:bg-amber-100")}>
        <X size={16} />
      </button>
    </section>
  );
}
