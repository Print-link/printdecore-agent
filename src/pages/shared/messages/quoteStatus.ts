import { useThemeClasses } from "../../../lib/theme";
import type { WhatsAppQuote } from "../../../services/api/whatsappQuotes";
import { timeAgo } from "./chatDisplay";

// ─── Status, in words ───────────────────────────────────────────────────

/** What a quote's status means for the shop, in a few words */
export type Tone = "muted" | "waiting" | "paid" | "bad";

export function describeQuote(q: WhatsAppQuote): { text: string; tone: Tone } {
  switch (q.status) {
    case "paid":
      return { text: q.paidAt ? `Paid ${timeAgo(q.paidAt)}` : "Paid", tone: "paid" };
    case "viewed":
      return { text: q.viewedAt ? `Opened ${timeAgo(q.viewedAt)}` : "Opened, not paid", tone: "waiting" };
    case "accepted":
      return { text: "Accepted", tone: "waiting" };
    case "declined":
      return { text: "Declined", tone: "bad" };
    case "cancelled":
      return { text: "Cancelled", tone: "muted" };
    case "expired":
      return { text: "Expired", tone: "muted" };
    default:
      return { text: "Not opened yet", tone: "muted" };
  }
}

export function useToneClass() {
  const t = useThemeClasses();
  return (tone: Tone) =>
    ({
      muted: t.textSecondary,
      waiting: t.isDark ? "text-amber-300" : "text-amber-700",
      paid: t.isDark ? "text-emerald-300" : "text-emerald-700",
      bad: t.isDark ? "text-rose-300" : "text-rose-700",
    })[tone];
}

