import { useCallback, useEffect, useState } from "react";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { whatsappQuoteApi, type WhatsAppQuote } from "../../../services/api/whatsappQuotes";
import { whatsappService } from "../../../services/whatsappService";
import { queryClient } from "../../../lib/queryClient";

/**
 * Quotes per chat, cached.
 *
 * - One React Query entry per chat, so opening a chat you've seen before
 *   shows its quotes (and every quote card's status) at once, then
 *   refreshes quietly in the background.
 * - A copy is kept in sessionStorage, so a page reload in the same tab
 *   doesn't start from nothing either. It's scoped to the signed-in
 *   account and goes when the tab closes.
 * - Live updates from the server are written into the cache whether or
 *   not the chat is open (startQuoteSync, once, from the app layout).
 * - "Just paid" fires only when a quote actually changes to paid, never
 *   for one that was already paid when the chat loaded.
 */

const STALE_MS = 60_000;
const KEEP_MS = 30 * 60_000;
const OPEN = ["pending", "viewed", "accepted"];

export const chatQuotesKey = (chatId: string) => ["chatQuotes", chatId] as const;

// ─── Session snapshot ────────────────────────────────────────────────

const storageKey = () => {
  try {
    const token = localStorage.getItem("auth-token") ?? "";
    // A short fingerprint of the session, so one account never sees another's cache
    let h = 0;
    for (let i = 0; i < token.length; i++) h = (h * 31 + token.charCodeAt(i)) | 0;
    return `pd-chat-quotes:${h}`;
  } catch {
    return "pd-chat-quotes";
  }
};

type Snapshot = Record<string, { at: number; quotes: WhatsAppQuote[] }>;

function readSnapshot(): Snapshot {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey()) || "{}");
  } catch {
    return {};
  }
}

function writeSnapshot(chatId: string, quotes: WhatsAppQuote[]) {
  try {
    const all = readSnapshot();
    all[chatId] = { at: Date.now(), quotes };
    // Keep the 60 most recent chats
    const kept = Object.entries(all)
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, 60);
    sessionStorage.setItem(storageKey(), JSON.stringify(Object.fromEntries(kept)));
  } catch {
    // Storage full or blocked: the in-memory cache still works
  }
}

// ─── Fetching ────────────────────────────────────────────────────────

async function fetchQuotes(chatId: string): Promise<WhatsAppQuote[]> {
  const quotes = sortQuotes(await whatsappQuoteApi.getQuotesForChat(chatId));
  writeSnapshot(chatId, quotes);
  for (const q of quotes) if (q.status === "paid") knownPaid.add(q.id);
  return quotes;
}

const quotesQuery = (chatId: string) => ({
  queryKey: chatQuotesKey(chatId),
  queryFn: () => fetchQuotes(chatId),
  staleTime: STALE_MS,
  gcTime: KEEP_MS,
});

/** Start loading a chat's quotes early (e.g. when the pointer rests on it in the list) */
export function prefetchChatQuotes(chatId: string, client: QueryClient = queryClient) {
  if (!chatId || chatId.endsWith("@g.us")) return;
  client.prefetchQuery(quotesQuery(chatId)).catch(() => {});
}

// ─── Live updates and "just paid" ────────────────────────────────────

/** Quotes known to be paid already, so a repeated update isn't news */
const knownPaid = new Set<string>();
type PaidListener = (quote: WhatsAppQuote, chatId: string) => void;
const paidListeners = new Set<PaidListener>();

/** Called when a quote changes to paid while the dashboard is open */
export function onQuotePaid(listener: PaidListener): () => void {
  paidListeners.add(listener);
  return () => {
    paidListeners.delete(listener);
  };
}

let syncing = false;

/** Subscribe once to the server's quote updates and keep the cache current */
export function startQuoteSync(client: QueryClient = queryClient) {
  if (syncing) return;
  syncing = true;
  whatsappService.on("quote_updated", (quote: WhatsAppQuote, chatId: string) => {
    const key = chatQuotesKey(chatId);
    const cached = client.getQueryData<WhatsAppQuote[]>(key);
    const before = cached?.find((q) => q.id === quote.id);

    let isNewPayment = false;
    if (quote.status === "paid" && !knownPaid.has(quote.id)) {
      if (before) isNewPayment = before.status !== "paid";
      else {
        // Not seen before: only news if it was paid in the last few minutes
        const paidAt = quote.paidAt ? new Date(quote.paidAt).getTime() : Date.now();
        isNewPayment = Date.now() - paidAt < 10 * 60_000;
      }
    }
    if (quote.status === "paid") knownPaid.add(quote.id);

    if (cached) {
      const next = before
        ? cached.map((q) => (q.id === quote.id ? { ...q, ...quote } : q))
        : sortQuotes([quote, ...cached]);
      client.setQueryData(key, next);
      writeSnapshot(chatId, next);
    } else {
      // Not loaded this session: load it fresh next time the chat opens
      client.invalidateQueries({ queryKey: key });
    }

    if (isNewPayment) paidListeners.forEach((fn) => fn(quote, chatId));
  });
}

// ─── The hook ────────────────────────────────────────────────────────

export function useChatQuotes(chatId: string, enabled: boolean) {
  const query = useQuery({
    ...quotesQuery(chatId),
    enabled: enabled && !!chatId,
    initialData: () => {
      const saved = readSnapshot()[chatId];
      if (saved) for (const q of saved.quotes) if (q.status === "paid") knownPaid.add(q.id);
      return saved?.quotes;
    },
    initialDataUpdatedAt: () => readSnapshot()[chatId]?.at,
  });

  /** A quote that was paid while this chat was open, for a short highlight */
  const [justPaidId, setJustPaidId] = useState<string | null>(null);
  useEffect(() => {
    setJustPaidId(null);
    return onQuotePaid((quote, quoteChatId) => {
      if (quoteChatId === chatId) setJustPaidId(quote.id);
    });
  }, [chatId]);
  useEffect(() => {
    if (!justPaidId) return;
    const timer = setTimeout(() => setJustPaidId(null), 8000);
    return () => clearTimeout(timer);
  }, [justPaidId]);

  const { refetch } = query;
  const refresh = useCallback(() => {
    refetch();
  }, [refetch]);

  return {
    quotes: query.data ?? EMPTY,
    /** True once this chat's quotes are known (from cache or the server) */
    ready: !enabled || query.data !== undefined || query.isError,
    loading: query.isFetching,
    refresh,
    justPaidId,
  };
}

const EMPTY: WhatsAppQuote[] = [];

// ─── Helpers ─────────────────────────────────────────────────────────

export const isOpenQuote = (q: WhatsAppQuote) => OPEN.includes(q.status);

function sortQuotes(quotes: WhatsAppQuote[]): WhatsAppQuote[] {
  return [...quotes].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

/** Formats an amount the way shops in each country write it */
export function formatMoney(amount: number, currency: string = "GHS"): string {
  const symbols: Record<string, string> = { GHS: "GH₵", NGN: "₦", KES: "KSh ", ZAR: "R", USD: "$" };
  const value = Number(amount).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${symbols[currency] ?? `${currency} `}${value}`;
}

/** The quote a chat message refers to, matched by message id or payment link */
export function findQuoteForMessage(
  quotes: WhatsAppQuote[],
  messageId: string,
  body: string,
): WhatsAppQuote | undefined {
  return quotes.find(
    (q) =>
      (q.whatsappMessageId && q.whatsappMessageId === messageId) ||
      (q.token && body.includes(q.token)),
  );
}
