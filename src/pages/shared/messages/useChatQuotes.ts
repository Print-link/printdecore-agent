import { useCallback, useEffect, useState } from "react";
import { whatsappQuoteApi, type WhatsAppQuote } from "../../../services/api/whatsappQuotes";
import { whatsappService } from "../../../services/whatsappService";

/**
 * Quotes sent in one chat. Loads when the chat opens and updates live when
 * the customer views, pays or declines a quote.
 */
export function useChatQuotes(chatId: string, enabled: boolean) {
  const [quotes, setQuotes] = useState<WhatsAppQuote[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  /** Id of a quote that was just paid while this chat was open, for a short highlight */
  const [justPaidId, setJustPaidId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const data = await whatsappQuoteApi.getQuotesForChat(chatId);
      setQuotes(sortQuotes(data));
      setLoaded(true);
    } catch {
      // Keep whatever we had; the strip shows nothing new
    } finally {
      setLoading(false);
    }
  }, [chatId, enabled]);

  useEffect(() => {
    setQuotes([]);
    setLoaded(false);
    setJustPaidId(null);
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!enabled) return;
    const onUpdate = (quote: WhatsAppQuote, quoteChatId: string) => {
      if (quoteChatId !== chatId) return;
      setQuotes((prev) => {
        const i = prev.findIndex((q) => q.id === quote.id);
        if (i === -1) return sortQuotes([quote, ...prev]);
        const next = [...prev];
        next[i] = { ...next[i], ...quote };
        return next;
      });
      if (quote.status === "paid") setJustPaidId(quote.id);
    };
    whatsappService.on("quote_updated", onUpdate);
    return () => whatsappService.off("quote_updated", onUpdate);
  }, [chatId, enabled]);

  useEffect(() => {
    if (!justPaidId) return;
    const timer = setTimeout(() => setJustPaidId(null), 8000);
    return () => clearTimeout(timer);
  }, [justPaidId]);

  return { quotes, loading, loaded, refresh, justPaidId };
}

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
