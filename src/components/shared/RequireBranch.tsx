import { Store, SpinnerRing } from "../icons";
import { Button, EmptyState } from "../ui";
import { useLocation } from "react-router-dom";
import { SetupEmpty } from "./SetupEmpty";
import { isMainPage } from "../../lib/shopSetup";
import { useThemeClasses } from "../../lib/theme";
import { cn } from "../../lib/utils";
import { useMyBranches, useSwitchBranch } from "../../hooks/useBranchScope";

/**
 * Shown in place of a page that works on one branch while the manager is
 * looking at all of them. Picking a branch opens the page for it.
 */
export function RequireBranch() {
  const { pathname } = useLocation();
  const t = useThemeClasses();
  const { data: branches, isLoading, refetch } = useMyBranches();
  const { switchTo, switchingTo } = useSwitchBranch();

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <SpinnerRing size={28} />
      </div>
    );
  }

  // A failed request says nothing about the shop's branches
  if (!branches) {
    return (
      <EmptyState
        title="Couldn't load your branches"
        description="Check your connection and try again."
        action={<Button onClick={() => refetch()}>Try again</Button>}
      />
    );
  }

  if (!branches.length) return <SetupEmpty step="branch" plain={!isMainPage(pathname)} />;

  return (
    <div className="max-w-xl mx-auto py-12">
      <div className="text-center mb-6">
        <h2 className={cn("text-lg font-semibold", t.text)}>
          Choose a branch
        </h2>
        <p className={cn("text-sm mt-1", t.textSecondary)}>
          This page works on one branch at a time. You can switch any time from the top of the menu.
        </p>
      </div>

      <div className={cn("rounded-xl border divide-y overflow-hidden", t.surface, t.border, t.isDark ? "divide-gray-700" : "divide-gray-200")}>
        {branches.map((b) => (
          <button
            key={b.id}
            type="button"
            disabled={!!switchingTo}
            onClick={() => switchTo(b)}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 text-left transition-colors disabled:opacity-60",
              t.isDark ? "hover:bg-gray-700/40" : "hover:bg-gray-50",
            )}
          >
            <span className={cn("w-9 h-9 rounded-lg flex items-center justify-center", t.isDark ? "bg-gray-700" : "bg-gray-100")}>
              <Store size={18} className={t.textSecondary} />
            </span>
            <span className="flex-1 min-w-0">
              <span className={cn("block text-sm font-medium truncate", t.text)}>{b.name}</span>
              {b.location?.address && (
                <span className={cn("block text-xs truncate", t.textTertiary)}>{b.location.address}</span>
              )}
            </span>
            {switchingTo === b.id && <SpinnerRing size={16} />}
          </button>
        ))}
      </div>
    </div>
  );
}
