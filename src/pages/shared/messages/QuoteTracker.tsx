import { useEffect, useState } from "react";
import { Receipt, CheckCircle, ChevronDown, ChevronUp, RefreshCw } from "../../../components/icons";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import type { WhatsAppQuote } from "../../../services/api/whatsappQuotes";
import { formatMoney } from "./useChatQuotes";
import { timeAgo } from "./chatDisplay";

// ─── Status styles ──────────────────────────────────────────────────────

type Tone = "amber" | "blue" | "violet" | "green" | "gray" | "red";

const QUOTE_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Awaiting payment", tone: "amber" },
  viewed: { label: "Viewed", tone: "blue" },
  accepted: { label: "Accepted", tone: "violet" },
  paid: { label: "Paid", tone: "green" },
  expired: { label: "Expired", tone: "gray" },
  cancelled: { label: "Cancelled", tone: "red" },
  declined: { label: "Declined", tone: "red" },
};

const TONE_CLASSES: Record<Tone, { light: string; dark: string; dot: string }> = {
  amber: { light: "bg-amber-50 text-amber-800 ring-amber-200", dark: "bg-amber-500/10 text-amber-300 ring-amber-500/30", dot: "bg-amber-500" },
  blue: { light: "bg-sky-50 text-sky-800 ring-sky-200", dark: "bg-sky-500/10 text-sky-300 ring-sky-500/30", dot: "bg-sky-500" },
  violet: { light: "bg-violet-50 text-violet-800 ring-violet-200", dark: "bg-violet-500/10 text-violet-300 ring-violet-500/30", dot: "bg-violet-500" },
  green: { light: "bg-emerald-50 text-emerald-800 ring-emerald-200", dark: "bg-emerald-500/10 text-emerald-300 ring-emerald-500/30", dot: "bg-emerald-500" },
  gray: { light: "bg-gray-100 text-gray-600 ring-gray-200", dark: "bg-gray-700 text-gray-300 ring-gray-600", dot: "bg-gray-400" },
  red: { light: "bg-rose-50 text-rose-700 ring-rose-200", dark: "bg-rose-500/10 text-rose-300 ring-rose-500/30", dot: "bg-rose-500" },
};

export function QuoteStatusPill({ status, className }: { status: string; className?: string }) {
  const t = useThemeClasses();
  const cfg = QUOTE_STATUS[status] || QUOTE_STATUS.pending;
  const tone = TONE_CLASSES[cfg.tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap",
        t.isDark ? tone.dark : tone.light,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />
      {cfg.label}
    </span>
  );
}

function ago(date?: string): string {
  return date ? timeAgo(date) : "";
}

// ─── Component ──────────────────────────────────────────────────────────

interface QuoteTrackerProps {
  quotes: WhatsAppQuote[];
  loading: boolean;
  justPaidId: string | null;
  onRefresh: () => void;
}

/**
 * A strip under the chat header that always shows where this customer's
 * quotes stand. It turns green the moment a quote is paid.
 */
export default function QuoteTracker({ quotes, loading, justPaidId, onRefresh }: QuoteTrackerProps) {
  const t = useThemeClasses();
  const [expanded, setExpanded] = useState(false);

  // Collapse when switching chats (the list changes completely)
  const firstId = quotes[quotes.length - 1]?.id;
  useEffect(() => setExpanded(false), [firstId]);

  if (quotes.length === 0) return null;

  const latest = quotes[0];
  const open = quotes.filter((q) => ["pending", "viewed", "accepted"].includes(q.status));
  const paid = quotes.filter((q) => q.status === "paid");
  const collected = paid.reduce((sum, q) => sum + Number(q.amount), 0);
  const justPaid = justPaidId ? quotes.find((q) => q.id === justPaidId) : undefined;

  return (
    <div
      className={cn(
        "border-b transition-colors duration-500",
        t.border,
        justPaid
          ? t.isDark ? "bg-emerald-500/10" : "bg-emerald-50"
          : t.isDark ? "bg-gray-800" : "bg-white",
      )}
    >
      <button
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full flex items-center gap-3 px-4 md:px-6 py-2.5 text-left"
      >
        {justPaid ? (
          <>
            <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shrink-0">
              <span className="absolute inset-0 rounded-full bg-emerald-500 animate-ping opacity-40" />
              <CheckCircle size={16} className="relative" />
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block text-sm font-semibold", t.isDark ? "text-emerald-300" : "text-emerald-800")}>
                Payment received · {formatMoney(justPaid.amount, justPaid.currency)}
              </span>
              <span className={cn("block text-xs truncate", t.isDark ? "text-emerald-300/80" : "text-emerald-700")}>
                {justPaid.category} was paid just now
              </span>
            </span>
          </>
        ) : (
          <>
            <span
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full shrink-0",
                t.isDark ? "bg-gray-700 text-amber-300" : "bg-amber-50 text-amber-600",
              )}
            >
              <Receipt size={14} />
            </span>
            <span className="min-w-0 flex-1 flex items-center gap-2">
              <span className={cn("text-sm font-medium truncate", t.text)}>{latest.category}</span>
              <span className={cn("text-sm tabular-nums shrink-0", t.textSecondary)}>
                {formatMoney(latest.amount, latest.currency)}
              </span>
              <QuoteStatusPill status={latest.status} className="shrink-0" />
            </span>
          </>
        )}

        <span className="hidden sm:flex items-center gap-3 shrink-0 text-xs">
          {open.length > 0 && (
            <span className={t.textSecondary}>
              {open.length} open
            </span>
          )}
          {collected > 0 && (
            <span className={cn("font-medium tabular-nums", t.isDark ? "text-emerald-300" : "text-emerald-700")}>
              {formatMoney(collected, paid[0]?.currency)} collected
            </span>
          )}
        </span>
        <span className={cn("flex items-center gap-1 text-xs shrink-0", t.textSecondary)}>
          <span className="hidden md:inline">{quotes.length === 1 ? "1 quote" : `${quotes.length} quotes`}</span>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>

      {expanded && (
        <div className="px-4 md:px-6 pb-3">
          <ul className={cn("rounded-xl border divide-y overflow-hidden", t.border, t.isDark ? "divide-gray-700 bg-gray-800" : "divide-gray-100 bg-white")}>
            {quotes.map((quote) => (
              <li
                key={quote.id}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 transition-colors duration-700",
                  quote.id === justPaidId && (t.isDark ? "bg-emerald-500/10" : "bg-emerald-50"),
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium truncate", t.text)}>{quote.category}</p>
                  <p className={cn("text-xs truncate", t.textSecondary)}>
                    {quote.status === "paid" && quote.paidAt
                      ? `Paid ${ago(quote.paidAt)}`
                      : quote.status === "viewed" && quote.viewedAt
                        ? `Opened ${ago(quote.viewedAt)}`
                        : `Sent ${ago(quote.createdAt)}`}
                    {quote.description ? ` · ${quote.description}` : ""}
                  </p>
                </div>
                <QuoteStatusPill status={quote.status} />
                <span
                  className={cn(
                    "w-24 text-right text-sm font-semibold tabular-nums shrink-0",
                    quote.status === "paid" ? (t.isDark ? "text-emerald-300" : "text-emerald-700") : t.text,
                  )}
                >
                  {formatMoney(quote.amount, quote.currency)}
                </span>
              </li>
            ))}
          </ul>
          <div className={cn("flex items-center justify-between pt-2 text-xs", t.textSecondary)}>
            <span>
              {collected > 0 ? `${formatMoney(collected, paid[0]?.currency)} collected from ${paid.length} paid` : "Nothing paid yet"}
            </span>
            <button
              onClick={onRefresh}
              disabled={loading}
              className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1", t.isDark ? "hover:bg-gray-700" : "hover:bg-gray-100")}
            >
              <RefreshCw size={12} className={cn(loading && "animate-spin")} />
              Refresh
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
