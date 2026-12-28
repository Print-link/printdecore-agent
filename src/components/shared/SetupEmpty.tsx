import type { ComponentProps, ReactNode } from "react";
import { Button, EmptyState } from "../ui";
import { Illustration } from "./Illustration";
import { useThemeClasses } from "../../lib/theme";
import { cn } from "../../lib/utils";
import { SETUP, SETUP_ACTION_ID } from "../../lib/shopSetup";
import { SETUP_STEPS, useGoToStep, useShopSetup, type SetupStep } from "../../hooks/useShopSetup";
import { useMyBranches } from "../../hooks/useBranchScope";

/** Where the shop is in setup: three bars and "Step 2 of 3" */
export function SetupProgress({ step, branchName }: { step: SetupStep; branchName?: string }) {
  const t = useThemeClasses();
  const at = SETUP_STEPS.indexOf(step);
  return (
    <div className="mb-3 flex flex-col items-center gap-2">
      <div className="flex gap-1.5" aria-hidden="true">
        {SETUP_STEPS.map((s, i) => (
          <span key={s} className={cn("h-1.5 w-8 rounded-full", i <= at ? "bg-amber-400" : t.isDark ? "bg-gray-700" : "bg-gray-200")} />
        ))}
      </div>
      <p className={cn("text-xs font-medium", t.textSecondary)}>
        Step {at + 1} of {SETUP_STEPS.length}
        {branchName ? ` · ${branchName}` : ""}
      </p>
    </div>
  );
}

/** The step the shop is on, with its one button. Staff are told who can do it. */
export function SetupEmpty({
  step,
  secondary,
  size = "lg",
  plain = false,
  className,
}: {
  step: SetupStep;
  /** A quieter second way to do it, under the button */
  secondary?: ReactNode;
  size?: "md" | "lg";
  /** Words and button only, for pages that aren't a main one */
  plain?: boolean;
  className?: string;
}) {
  const go = useGoToStep();
  const { canDo, branchId } = useShopSetup();
  const { data: branches } = useMyBranches();
  const s = SETUP[step];
  // Which branch only matters when there are several
  const branchName = (branches?.length ?? 0) > 1 ? branches?.find((b) => b.id === branchId)?.name : undefined;

  if (!canDo) return <EmptyState art={plain ? undefined : step} size={plain ? "md" : size} title={s.staffTitle} description={s.staffDescription} className={className} />;
  return (
    <EmptyState
      art={plain ? undefined : step}
      size={plain ? "md" : size}
      eyebrow={!plain && <SetupProgress step={step} branchName={branchName} />}
      title={s.title}
      description={s.description}
      action={
        <div className="flex flex-col items-center gap-3">
          <Button id={SETUP_ACTION_ID} size={plain ? "md" : "lg"} onClick={() => go(step)}>
            {s.action}
          </Button>
          {secondary}
        </div>
      }
      className={className}
    />
  );
}

/** The same step in one row, above a page that already has something on it */
export function SetupCard({ step }: { step: SetupStep }) {
  const t = useThemeClasses();
  const go = useGoToStep();
  const { canDo } = useShopSetup();
  const s = SETUP[step];
  return (
    <section className={cn("flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl p-4", t.surface)}>
      <Illustration name={step} size="sm" className="w-20" />
      <div className="min-w-0 flex-1 basis-40">
        <p className={cn("text-sm font-semibold", t.text)}>{canDo ? s.title : s.staffTitle}</p>
        <p className={cn("text-sm", t.textSecondary)}>{canDo ? s.description : s.staffDescription}</p>
      </div>
      {canDo && (
        <Button id={SETUP_ACTION_ID} onClick={() => go(step)}>
          {s.action}
        </Button>
      )}
    </section>
  );
}

/**
 * A page with nothing on it yet. While the shop is being set up it leads to
 * the current step; after that it's the page's own empty state.
 */
export function PageEmpty(props: ComponentProps<typeof EmptyState>) {
  const { status, step } = useShopSetup();
  const t = useThemeClasses();
  if (status === "loading") {
    return (
      <div className={cn("flex flex-col items-center gap-3 py-12", props.className)} aria-busy="true">
        <div className={cn("h-36 w-48 animate-pulse rounded-2xl", t.isDark ? "bg-gray-700/50" : "bg-gray-200/60")} />
        <div className={cn("h-4 w-40 animate-pulse rounded", t.isDark ? "bg-gray-700/50" : "bg-gray-200/60")} />
      </div>
    );
  }
  if (step) return <SetupEmpty step={step} size="md" className={props.className} />;
  return <EmptyState {...props} />;
}
