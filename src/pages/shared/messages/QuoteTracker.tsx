import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "../../../components/icons";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import type { WhatsAppQuote } from "../../../services/api/whatsappQuotes";
import { formatMoney, isOpenQuote } from "./useChatQuotes";
import { timeAgo } from "./chatDisplay";
import { describeQuote, useToneClass } from "./quoteStatus";

/** A quote's status as one line of coloured text; paid gets a small tick */
export function QuoteStatus({ quote, className }: { quote: WhatsAppQuote; className?: string }) {
  const toneClass = useToneClass();
  const { text, tone } = describeQuote(quote);
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap", toneClass(tone), className)}>
      {tone === "paid" && (
        <svg viewBox="0 0 12 12" aria-hidden className="h-3 w-3 shrink-0">
          <path d="M2.5 6.5l2.25 2.25L9.5 3.75" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {text}
    </span>
  );
}

// ─── Strip under the chat header ────────────────────────────────────────

interface QuoteTrackerProps {
  quotes: WhatsAppQuote[];
  loading: boolean;
  justPaidId: string | null;
  onRefresh: () => void;
}

/**
 * One quiet line under the chat header: the latest quote and where it
 * stands, and what this customer has paid. Opens into the full list.
 */
export default function QuoteTracker({ quotes, loading, justPaidId, onRefresh }: QuoteTrackerProps) {
  const t = useThemeClasses();
  const toneClass = useToneClass();
  const [expanded, setExpanded] = useState(false);

  // Close the list when switching chats
  const oldestId = quotes[quotes.length - 1]?.id;
  useEffect(() => setExpanded(false), [oldestId]);

  if (quotes.length === 0) return null;

  const justPaid = justPaidId ? quotes.find((q) => q.id === justPaidId) : undefined;
  const latest = justPaid ?? quotes[0];
  const paid = quotes.filter((q) => q.status === "paid");
  const open = quotes.filter(isOpenQuote);
  const currency = quotes[0].currency;
  const collected = paid.reduce((sum, q) => sum + Number(q.amount), 0);
  const outstanding = open.reduce((sum, q) => sum + Number(q.amount), 0);

  return (
    <div
      className={cn(
        "relative border-b transition-colors duration-700",
        t.border,
        justPaid ? (t.isDark ? "bg-emerald-950/40" : "bg-emerald-50/70") : t.isDark ? "bg-gray-900" : "bg-white",
      )}
    >
      {justPaid && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-emerald-600" />}

      <button
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-4 px-4 py-2.5 text-left text-[13px] md:px-6"
      >
        <span className="flex min-w-0 flex-1 items-baseline gap-3">
          <span className={cn("truncate font-medium", t.text)}>{latest.category}</span>
          <span className={cn("shrink-0 tabular-nums", t.text)}>{formatMoney(latest.amount, latest.currency)}</span>
          {justPaid ? (
            <span className={cn("shrink-0 font-medium", toneClass("paid"))} role="status">
              Paid just now
            </span>
          ) : (
            <QuoteStatus quote={latest} className="shrink-0" />
          )}
        </span>

        <span className={cn("hidden shrink-0 items-baseline gap-4 tabular-nums sm:flex", t.textSecondary)}>
          {outstanding > 0 && <span>{formatMoney(outstanding, currency)} due</span>}
          {collected > 0 && <span className={toneClass("paid")}>{formatMoney(collected, currency)} paid</span>}
        </span>
        <span className={cn("flex shrink-0 items-center gap-1", t.textSecondary)}>
          <span className="hidden md:inline">{quotes.length === 1 ? "1 quote" : `${quotes.length} quotes`}</span>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>

      {expanded && (
        <div className="px-4 pb-3 md:px-6">
          <table className="w-full text-[13px]">
            <tbody className={cn("divide-y", t.isDark ? "divide-gray-800" : "divide-gray-100")}>
              {quotes.map((q) => (
                <tr key={q.id} className={cn(q.id === justPaidId && (t.isDark ? "bg-emerald-950/40" : "bg-emerald-50"))}>
                  <td className="py-2 pr-4 align-top">
                    <span className={cn("block font-medium", t.text)}>{q.category}</span>
                    <span className={cn("block text-xs", t.textTertiary)}>
                      Sent {timeAgo(q.createdAt)}
                      {q.description ? `, ${q.description}` : ""}
                    </span>
                  </td>
                  <td className="py-2 pr-4 align-top">
                    <QuoteStatus quote={q} />
                  </td>
                  <td className={cn("w-28 py-2 text-right align-top font-medium tabular-nums", t.text)}>
                    {formatMoney(q.amount, q.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className={cn("mt-2 flex items-center justify-between border-t pt-2 text-xs", t.border, t.textSecondary)}>
            <span className="tabular-nums">
              {formatMoney(collected, currency)} paid of {formatMoney(collected + outstanding, currency)} quoted
            </span>
            <button
              onClick={onRefresh}
              disabled={loading}
              className={cn("rounded px-1.5 py-0.5 font-medium hover:underline disabled:opacity-60", t.text)}
            >
              {loading ? "Checking…" : "Check again"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
