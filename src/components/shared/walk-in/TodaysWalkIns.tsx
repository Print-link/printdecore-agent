import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { walkInSalesApi } from "../../../services/api/walkInSales";
import { WALK_IN_PATH } from "../../../hooks/useBranchScope";
import { useAmount } from "../../../stores/hideAmountsStore";
import { HideAmountsButton } from "../HideAmountsButton";
import { ArrowRight } from "../../icons";
import { Skeleton } from "../../ui";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import { METHOD_LABEL, saleTime } from "./format";

const SHOWN = 3;

/** Home's look at the counter: today's takings and the last few sales */
export function TodaysWalkIns({ branchId, showBranch, className }: { branchId: string | null; showBranch: boolean; className?: string }) {
  const t = useThemeClasses();
  const money = useAmount();
  const { data, isError, refetch } = useQuery({
    queryKey: ["walkInSales", branchId, "today"],
    queryFn: () => walkInSalesApi.list(branchId, "today"),
    refetchInterval: 60000,
  });
  const latest = data?.sales.filter((s) => !s.cancelled).slice(0, SHOWN) ?? [];

  return (
    <section className={cn("rounded-xl", t.surface, className)}>
      <div className="flex items-start justify-between gap-3 px-5 py-4">
        <div className="min-w-0">
          <h2 className={cn("text-[15px] font-semibold", t.text)}>Walk-in sales today</h2>
          {data ? (
            <>
              <div className="flex items-center gap-1 mt-1">
                <p className={cn("text-2xl font-semibold tabular-nums tracking-tight", t.text)}>{money(data.total)}</p>
                <HideAmountsButton className="-my-1" />
              </div>
              <p className={cn("text-xs mt-0.5", t.textTertiary)}>
                {data.count} {data.count === 1 ? "sale" : "sales"}
                {!data.everyone && " recorded by you"}
              </p>
            </>
          ) : isError ? (
            <button type="button" onClick={() => refetch()} className={cn("text-sm mt-1 hover:underline", t.textSecondary)}>
              Couldn't load. Try again
            </button>
          ) : (
            <Skeleton className="h-8 w-36 mt-1.5" />
          )}
        </div>
        <Link to={WALK_IN_PATH} className="shrink-0 text-sm font-medium text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1">
          See all <ArrowRight size={14} />
        </Link>
      </div>
      {latest.length > 0 && (
        <ul className={cn("border-t divide-y", t.border, t.isDark ? "divide-gray-700" : "divide-gray-100")}>
          {latest.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-5 py-3">
              <div className="flex-1 min-w-0">
                <p className={cn("text-sm truncate", t.text)}>{s.item}</p>
                <p className={cn("text-xs truncate", t.textTertiary)}>
                  {[saleTime(s.createdAt), METHOD_LABEL[s.paymentMethod], showBranch && s.branchName].filter(Boolean).join(" · ")}
                </p>
              </div>
              <p className={cn("text-sm font-medium tabular-nums shrink-0", t.text)}>{money(s.amount)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
