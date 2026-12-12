import { memo, useEffect, useRef } from "react";
import {
  Spinner, FileText, Download, Reply, TickSent, TickDelivered,
  TickRead, AlertCircle, Clock, BarChart3, ShoppingBag, Receipt,
  ImageIcon, CheckCircle, RefreshCw,
} from "../../../components/icons";
import type { WhatsAppMessage, MessageStatus } from "../../../types/whatsapp";
import type { WhatsAppQuote } from "../../../services/api/whatsappQuotes";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import { format } from "date-fns";
import InlineFilePreview from "./InlineFilePreview";
import { QuoteStatusPill } from "./QuoteTracker";
import { formatMoney } from "./useChatQuotes";
import { timeAgo } from "./chatDisplay";

// ─── Status Tick ────────────────────────────────────────────────────────

function MessageStatusTick({ status }: { status?: MessageStatus }) {
  switch (status) {
    case "pending": return <Clock size={11} className="opacity-60" />;
    case "sent": return <TickSent size={14} className="opacity-60" />;
    case "delivered": return <TickDelivered size={14} className="opacity-60" />;
    case "read": return <TickRead size={14} className="text-sky-500" />;
    case "failed": return <AlertCircle size={13} className="text-rose-500" />;
    default: return <TickSent size={14} className="opacity-60" />;
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────

/** The day is shown by the date divider, so a bubble only needs the time */
function formatTime(timestamp: number): string {
  return format(new Date(timestamp), "HH:mm");
}

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

// ─── Poll / Catalog body renderer ────────────────────────────────────────

function parsePollBody(body: string): { question: string; options: string[] } | null {
  // Matches: 📊 *Question*\n1. Option\n2. Option ...
  const match = body.match(/^📊\s+\*(.+?)\*\n([\s\S]+)$/);
  if (!match) return null;
  const options = match[2].split("\n").map(l => l.replace(/^\d+\.\s*/, "").trim()).filter(Boolean);
  if (options.length < 2) return null;
  return { question: match[1], options };
}

function parseCatalogBody(body: string): { header: string; items: { name: string; description?: string; price?: string }[]; footer?: string } | null {
  // Matches: 📋 *Header*\n\n*1. Item*\n   desc\n   💰 price ...
  const match = body.match(/^📋\s+\*(.+?)\*\n([\s\S]+)$/);
  if (!match) return null;
  const lines = match[2].split("\n");
  const items: { name: string; description?: string; price?: string }[] = [];
  let footer: string | undefined;
  let current: { name: string; description?: string; price?: string } | null = null;

  for (const line of lines) {
    const itemMatch = line.match(/^\*\d+\.\s+(.+?)\*$/);
    if (itemMatch) {
      if (current) items.push(current);
      current = { name: itemMatch[1] };
    } else if (current && line.trim().startsWith("💰")) {
      current.price = line.trim().replace("💰", "").trim();
    } else if (current && line.trim() && !line.startsWith("_")) {
      current.description = line.trim();
    } else if (line.startsWith("_") && line.endsWith("_")) {
      footer = line.slice(1, -1);
    }
  }
  if (current) items.push(current);
  if (items.length === 0) return null;
  return { header: match[1], items, footer };
}

function parseQuoteBody(body: string): { branch?: string; category: string; description?: string; total: string; validUntil?: string; paymentLink?: string } | null {
  // Matches: 📋 *QUOTE*\n\n🏢 *Branch*\n\n📂 *Category:* ...\n💰 *Total: ...*\n\n💳 Pay here: ...
  if (!body.startsWith("📋 *QUOTE*")) return null;
  const lines = body.split("\n");
  let branch: string | undefined;
  let category = "";
  let description: string | undefined;
  let total = "";
  let validUntil: string | undefined;
  let paymentLink: string | undefined;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("🏢")) {
      branch = trimmed.replace(/🏢\s*\*?|\*$/g, "").trim();
    } else if (trimmed.startsWith("📂")) {
      category = trimmed.replace(/📂\s*\*?Category:\*?\s*/i, "").trim();
    } else if (trimmed.startsWith("📝")) {
      description = trimmed.replace(/📝\s*\*?Details:\*?\s*/i, "").trim();
    } else if (trimmed.startsWith("💰")) {
      total = trimmed.replace(/💰\s*\*?Total:\s*|\*$/g, "").trim();
    } else if (trimmed.startsWith("⏳")) {
      validUntil = trimmed.replace("⏳", "").trim();
    } else if (trimmed.startsWith("💳")) {
      paymentLink = trimmed.replace(/💳\s*Pay here:\s*/i, "").trim();
    }
  }

  if (!category && !total) return null;
  return { branch, category, description, total, validUntil, paymentLink };
}

function PollOrCatalogBody({ message, isFromMe }: { message: WhatsAppMessage; isFromMe: boolean }) {
  const t = useThemeClasses();

  // Try poll
  if (message.mediaType === "poll" || message.body.startsWith("📊 *")) {
    const poll = parsePollBody(message.body);
    if (poll) {
      const votes = message.pollVotes;
      const totalVotes = votes ? votes.reduce((sum, v) => sum + v.count, 0) : 0;

      return (
        <div className="min-w-[220px]">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 size={16} className={isFromMe ? "text-gray-700" : "text-blue-500"} />
            <span className="text-xs font-semibold uppercase tracking-wide opacity-60">Poll</span>
            {totalVotes > 0 && (
              <span className="text-xs opacity-50 ml-auto">
                {totalVotes} vote{totalVotes !== 1 ? "s" : ""}
              </span>
            )}
          </div>
          <p className="text-sm font-bold mb-2">{poll.question}</p>
          <div className="space-y-1.5">
            {poll.options.map((opt, i) => {
              const voteData = votes?.find(v => v.optionName === opt);
              const count = voteData?.count || 0;
              const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;

              return (
                <div
                  key={i}
                  className={cn(
                    "relative px-3 py-2 rounded-lg text-sm border overflow-hidden",
                    isFromMe
                      ? "bg-white/60 border-amber-300/60"
                      : t.isDark ? "bg-gray-600/50 border-gray-500/50" : "bg-gray-50 border-gray-200",
                  )}
                >
                  {/* Vote progress bar */}
                  {totalVotes > 0 && pct > 0 && (
                    <div
                      className={cn(
                        "absolute inset-y-0 left-0 rounded-lg transition-all duration-500",
                        isFromMe ? "bg-amber-500/25" : t.isDark ? "bg-blue-500/20" : "bg-blue-100",
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  )}
                  <div className="relative flex items-center justify-between gap-2">
                    <span>{opt}</span>
                    {totalVotes > 0 && (
                      <span className="text-xs font-semibold opacity-70 flex-shrink-0">
                        {count > 0 ? `${pct}%` : ""}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }
  }

  // Try quote
  if (message.body.startsWith("📋 *QUOTE*")) {
    const quote = parseQuoteBody(message.body);
    if (quote) {
      return (
        <div className="w-full max-w-[260px]">
          <div className="flex items-center gap-2 mb-2">
            <Receipt size={14} className={isFromMe ? "text-gray-700" : "text-amber-500"} />
            <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">Quote</span>
          </div>
          {quote.branch && <p className="text-xs font-semibold mb-1.5">{quote.branch}</p>}
          <div className={cn(
            "px-3 py-2 rounded-lg border mb-2",
            isFromMe ? "bg-white/60 border-amber-300/60" : t.isDark ? "bg-gray-600/40 border-gray-500/40" : "bg-gray-50 border-gray-200",
          )}>
            <p className="text-xs opacity-70">{quote.category}</p>
            {quote.description && <p className="text-xs mt-0.5">{quote.description}</p>}
            <p className="text-base font-bold mt-1">{quote.total}</p>
          </div>
          {quote.validUntil && <p className="text-[10px] opacity-50 mb-1">{quote.validUntil}</p>}
          {quote.paymentLink && (
            <a
              href={quote.paymentLink}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "block text-center text-xs font-semibold py-2 rounded-lg transition-colors",
                isFromMe
                  ? "bg-gray-900/80 text-white hover:bg-gray-900"
                  : "bg-amber-400 text-gray-900 hover:bg-amber-500",
              )}
            >
              Pay Now
            </a>
          )}
        </div>
      );
    }
  }

  // Try catalog
  if (message.body.startsWith("📋 *")) {
    const catalog = parseCatalogBody(message.body);
    if (catalog) {
      return (
        <div className="min-w-[220px]">
          <div className="flex items-center gap-2 mb-2">
            <ShoppingBag size={16} className={isFromMe ? "text-gray-700" : "text-purple-500"} />
            <span className="text-xs font-semibold uppercase tracking-wide opacity-60">Catalog</span>
          </div>
          <p className="text-sm font-bold mb-2">{catalog.header}</p>
          <div className="space-y-2">
            {catalog.items.map((item, i) => (
              <div
                key={i}
                className={cn(
                  "px-3 py-2 rounded-lg border",
                  isFromMe
                    ? "bg-white/60 border-amber-300/60"
                    : t.isDark ? "bg-gray-600/50 border-gray-500/50" : "bg-gray-50 border-gray-200",
                )}
              >
                <p className="text-sm font-semibold">{item.name}</p>
                {item.description && <p className="text-xs opacity-70 mt-0.5">{item.description}</p>}
                {item.price && <p className="text-xs font-bold mt-1">{item.price}</p>}
              </div>
            ))}
          </div>
          {catalog.footer && (
            <p className="text-xs opacity-60 mt-2 italic">{catalog.footer}</p>
          )}
        </div>
      );
    }
  }

  // Default: plain text with WhatsApp-style bold/italic formatting
  return <FormattedBody body={message.body} />;
}

function FormattedBody({ body }: { body: string }) {
  // Render WhatsApp-style formatting: *bold*, _italic_, ~strikethrough~
  const parts = body.split(/(\*[^*]+\*|_[^_]+_|~[^~]+~)/g);
  return (
    <p className="text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">
      {parts.map((part, i) => {
        if (part.startsWith("*") && part.endsWith("*"))
          return <strong key={i}>{part.slice(1, -1)}</strong>;
        if (part.startsWith("_") && part.endsWith("_"))
          return <em key={i}>{part.slice(1, -1)}</em>;
        if (part.startsWith("~") && part.endsWith("~"))
          return <s key={i}>{part.slice(1, -1)}</s>;
        return <span key={i}>{part}</span>;
      })}
    </p>
  );
}

// ─── Quote and payment cards ─────────────────────────────────────────────

/** A quote sent in the chat, with its live status from the quotes list */
function QuoteCard({ message, quote }: { message: WhatsAppMessage; quote?: WhatsAppQuote }) {
  const t = useThemeClasses();
  const parsed = parseQuoteBody(message.body);
  if (!parsed) return <FormattedBody body={message.body} />;

  const status = quote?.status;
  const paid = status === "paid";

  return (
    <div className="w-[260px] max-w-full">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold opacity-70">
          <Receipt size={13} />
          Quote{parsed.branch ? ` · ${parsed.branch}` : ""}
        </span>
        {status && <QuoteStatusPill status={status} />}
      </div>
      <div
        className={cn(
          "rounded-xl px-3 py-2.5",
          t.isDark ? "bg-black/20" : "bg-white/70 ring-1 ring-black/5",
        )}
      >
        <p className="text-xs opacity-70">{parsed.category}</p>
        {parsed.description && <p className="text-xs mt-0.5 line-clamp-2">{parsed.description}</p>}
        <p className="text-lg font-bold tabular-nums mt-1">
          {quote ? formatMoney(quote.amount, quote.currency) : parsed.total}
        </p>
      </div>
      {paid ? (
        <p className={cn("mt-2 flex items-center gap-1.5 text-xs font-semibold", t.isDark ? "text-emerald-300" : "text-emerald-700")}>
          <CheckCircle size={14} />
          Paid{quote?.paidAt ? ` ${timeAgo(quote.paidAt)}` : ""}
        </p>
      ) : (
        <>
          {parsed.validUntil && <p className="mt-2 text-[11px] opacity-60">{parsed.validUntil}</p>}
          {parsed.paymentLink && (
            <a
              href={parsed.paymentLink}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "mt-2 block rounded-lg py-2 text-center text-xs font-semibold transition-colors",
                t.isDark ? "bg-white/10 hover:bg-white/15" : "bg-gray-900 text-white hover:bg-gray-800",
              )}
            >
              Open payment page
            </a>
          )}
        </>
      )}
    </div>
  );
}

/** The automatic "Payment Received" message the shop's WhatsApp sends */
function PaymentReceivedCard({ body }: { body: string }) {
  const t = useThemeClasses();
  const amount = body.match(/payment of \*(.+?)\*/i)?.[1];
  const item = body.match(/for \*(.+?)\*/i)?.[1];
  const reference = body.match(/Reference:\s*(\S+)/i)?.[1];
  return (
    <div className="w-[260px] max-w-full">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white">
          <CheckCircle size={16} />
        </span>
        <div>
          <p className={cn("text-sm font-semibold", t.isDark ? "text-emerald-300" : "text-emerald-800")}>Payment received</p>
          {item && <p className="text-xs opacity-70">{item}</p>}
        </div>
      </div>
      {amount && <p className="mt-2 text-lg font-bold tabular-nums">{amount}</p>}
      {reference && <p className="mt-0.5 text-[11px] opacity-60 font-mono break-all">Ref {reference}</p>}
    </div>
  );
}

// ─── Media ──────────────────────────────────────────────────────────────

const AUTO_LOAD_TYPES = new Set(["image", "sticker", "video", "audio"]);

const MEDIA_LABEL: Record<string, string> = {
  image: "Photo",
  sticker: "Sticker",
  video: "Video",
  audio: "Voice message",
  document: "Document",
};

/**
 * A photo, video or voice message whose file hasn't been fetched yet.
 * It asks for the file as soon as it scrolls into view.
 */
function PendingMedia({
  message, loading, failed, onLoad,
}: {
  message: WhatsAppMessage;
  loading: boolean;
  failed: boolean;
  onLoad: (id: string) => void;
}) {
  const t = useThemeClasses();
  const ref = useRef<HTMLDivElement>(null);
  const requested = useRef(false);
  const type = message.mediaType || "document";
  const label = MEDIA_LABEL[type] || "File";

  useEffect(() => {
    const el = ref.current;
    if (!el || failed || requested.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !requested.current) {
          requested.current = true;
          onLoad(message.id);
          observer.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [failed, message.id, onLoad]);

  const tall = type === "image" || type === "video" || type === "sticker";

  return (
    <div
      ref={ref}
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-xl text-center",
        tall ? "w-64 max-w-full aspect-[4/3]" : "w-64 max-w-full h-14 flex-row",
        t.isDark ? "bg-black/20" : "bg-black/[0.04]",
        loading && !failed && "animate-pulse",
      )}
    >
      {failed ? (
        <>
          <p className="text-xs opacity-70 px-4">
            {label} not available. It may have been deleted from WhatsApp.
          </p>
          <button
            onClick={() => onLoad(message.id)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:underline"
          >
            <RefreshCw size={12} /> Try again
          </button>
        </>
      ) : (
        <>
          {loading ? <Spinner size="sm" /> : <ImageIcon size={22} className="opacity-40" />}
          <span className="text-xs opacity-60">{loading ? `Loading ${label.toLowerCase()}…` : label}</span>
        </>
      )}
    </div>
  );
}

// ─── Props ──────────────────────────────────────────────────────────────

interface MessageBubbleProps {
  message: WhatsAppMessage;
  /** Quote this message sent, if any — gives the card its live status */
  quote?: WhatsAppQuote;
  /** Show the sender's name (group chats, first message of a run) */
  showSender: boolean;
  /** First / last message in a run from the same person, for spacing and the bubble tail */
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  showReactionPicker: boolean;
  downloadingFile: boolean;
  loadingMedia: boolean;
  mediaFailed: boolean;
  onReply: (msg: WhatsAppMessage) => void;
  onReact: (msgId: string, emoji: string) => void;
  onToggleReactionPicker: (msgId: string) => void;
  onSaveFile: (url: string, filename: string, msgId: string) => void;
  /** Fetch a file and save it to the computer (documents) */
  onDownloadMedia: (msgId: string) => void;
  /** Fetch a file to show it in the chat (photos, videos, voice) */
  onLoadMedia: (msgId: string) => void;
}

// ─── Component ──────────────────────────────────────────────────────────

function MessageBubbleInner({
  message, quote, showSender, isFirstInGroup, isLastInGroup,
  showReactionPicker, downloadingFile, loadingMedia, mediaFailed,
  onReply, onReact, onToggleReactionPicker, onSaveFile, onDownloadMedia, onLoadMedia,
}: MessageBubbleProps) {
  const t = useThemeClasses();
  const mine = message.isFromMe;
  const body = message.body || "";
  const isQuote = body.startsWith("📋 *QUOTE*");
  const isPaymentReceipt = body.startsWith("✅ *Payment Received*");
  const isPhotoOnly =
    message.hasMedia && !!message.mediaUrl && (message.mediaType === "image" || message.mediaType === "sticker") && !body;
  const isUnsupported =
    message.mediaType === "unsupported" || (!message.hasMedia && !body.trim());
  const showBodyText =
    !!body && !(message.hasMedia && (body === "Document" || body === message.mediaFilename || body === "Audio message" || body === "Sticker"));
  const isTemp = message.id.startsWith("temp-");

  const actionBtn = cn(
    "p-1.5 rounded-full transition-colors",
    t.isDark ? "hover:bg-gray-700 text-gray-400" : "hover:bg-gray-200/80 text-gray-500",
  );

  const actions = !isTemp && (
    <div
      className={cn(
        "self-center flex items-center opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity",
        mine ? "mr-1 flex-row-reverse" : "ml-1",
      )}
    >
      <button onClick={() => onReply(message)} className={actionBtn} title="Reply" aria-label="Reply">
        <Reply size={14} />
      </button>
      <button onClick={() => onToggleReactionPicker(message.id)} className={actionBtn} title="React" aria-label="React">
        <span className="text-sm leading-none">🙂</span>
      </button>
    </div>
  );

  return (
    <div
      id={`msg-${message.id}`}
      className={cn(
        "flex group rounded-xl transition-shadow duration-300",
        mine ? "justify-end" : "justify-start",
        isFirstInGroup ? "mt-3" : "mt-0.5",
      )}
    >
      {mine && actions}

      <div className={cn("max-w-[min(78%,36rem)] flex flex-col", mine ? "items-end" : "items-start")}>
        {showSender && !mine && (
          <span className={cn("text-xs font-semibold mb-1 px-1", t.isDark ? "text-amber-300" : "text-amber-700")}>
            {message.contactName || "Unknown"}
          </span>
        )}

        <div
          className={cn(
            "relative rounded-2xl text-[14px] leading-relaxed",
            isPhotoOnly ? "p-1" : "px-3 pt-2 pb-1.5",
            mine
              ? t.isDark
                ? "bg-amber-500/15 text-amber-50 ring-1 ring-amber-500/20"
                : "bg-[#FFF4D6] text-gray-900 ring-1 ring-amber-200/80"
              : t.isDark
                ? "bg-gray-800 text-gray-100 ring-1 ring-gray-700"
                : "bg-white text-gray-900 ring-1 ring-black/[0.06] shadow-[0_1px_1px_rgba(0,0,0,0.04)]",
            isPaymentReceipt && (t.isDark ? "ring-emerald-500/40" : "ring-emerald-300 bg-emerald-50"),
            isLastInGroup && (mine ? "rounded-br-md" : "rounded-bl-md"),
          )}
        >
          {/* Quoted message */}
          {message.quotedMessage && (
            <button
              type="button"
              className={cn(
                "mb-1.5 block w-full text-left px-2.5 py-1.5 rounded-lg border-l-[3px] text-xs",
                mine
                  ? t.isDark ? "bg-black/20 border-amber-400" : "bg-amber-100/70 border-amber-500"
                  : t.isDark ? "bg-black/20 border-amber-400" : "bg-gray-100 border-amber-400",
              )}
              onClick={() => {
                const el = document.getElementById(`msg-${message.quotedMessage!.id}`);
                if (el) {
                  el.scrollIntoView({ behavior: "smooth", block: "center" });
                  el.classList.add("ring-2", "ring-amber-400");
                  setTimeout(() => el.classList.remove("ring-2", "ring-amber-400"), 1500);
                }
              }}
            >
              <span className={cn("block font-semibold mb-0.5", t.isDark ? "text-amber-300" : "text-amber-700")}>
                {message.quotedMessage.isFromMe ? "You" : message.quotedMessage.contactName || "Customer"}
              </span>
              <span className="line-clamp-2 opacity-80">
                {message.quotedMessage.mediaType && !message.quotedMessage.body
                  ? MEDIA_LABEL[message.quotedMessage.mediaType] || "Attachment"
                  : message.quotedMessage.body}
              </span>
            </button>
          )}

          {/* Media */}
          {message.hasMedia && (
            <div className={cn(showBodyText && "mb-1.5")}>
              {message.mediaUrl ? (
                <InlineFilePreview
                  url={message.mediaUrl}
                  filename={message.mediaFilename || undefined}
                  mediaType={message.mediaType || undefined}
                  isFromMe={mine}
                  onSave={() => onSaveFile(message.mediaUrl!, message.mediaFilename || "file", message.id)}
                  downloading={downloadingFile}
                />
              ) : AUTO_LOAD_TYPES.has(message.mediaType || "") ? (
                <PendingMedia message={message} loading={loadingMedia} failed={mediaFailed} onLoad={onLoadMedia} />
              ) : (
                <div className={cn("flex items-center gap-3 rounded-xl p-2.5 w-64 max-w-full", t.isDark ? "bg-black/20" : "bg-black/[0.04]")}>
                  <span className={cn("flex h-10 w-10 items-center justify-center rounded-lg shrink-0", t.isDark ? "bg-gray-700" : "bg-white ring-1 ring-black/5")}>
                    <FileText size={20} className="text-amber-500" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{message.mediaFilename || body || "Document"}</p>
                    {mediaFailed ? (
                      <p className="text-xs text-rose-500 mt-0.5">Not available any more</p>
                    ) : loadingMedia ? (
                      <p className="text-xs opacity-60 mt-0.5"><Spinner size="xs" className="inline-block mr-1" />Downloading…</p>
                    ) : (
                      <button
                        onClick={() => onDownloadMedia(message.id)}
                        className={cn("inline-flex items-center gap-1 text-xs font-semibold mt-0.5 hover:underline", t.isDark ? "text-amber-300" : "text-amber-700")}
                      >
                        <Download size={12} /> Download
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Body */}
          {isUnsupported ? (
            <p className="text-sm italic opacity-60">This message can't be shown here. Open WhatsApp on your phone to see it.</p>
          ) : isPaymentReceipt ? (
            <PaymentReceivedCard body={body} />
          ) : isQuote ? (
            <QuoteCard message={message} quote={quote} />
          ) : showBodyText ? (
            <PollOrCatalogBody message={message} isFromMe={mine} />
          ) : null}

          {/* Time + delivery ticks */}
          <span
            className={cn(
              "flex items-center justify-end gap-1 text-[11px] tabular-nums select-none",
              isPhotoOnly
                ? "absolute bottom-2 right-2.5 rounded-full bg-black/45 px-1.5 py-0.5 text-white"
                : "mt-0.5 -mb-0.5 opacity-60",
            )}
          >
            {formatTime(message.timestamp)}
            {mine && <MessageStatusTick status={message.status} />}
          </span>
        </div>

        {/* Reactions */}
        {message.reactions && message.reactions.length > 0 && (
          <div className={cn("flex flex-wrap gap-1 -mt-1.5 px-2 relative z-[1]", mine ? "justify-end" : "justify-start")}>
            {(() => {
              const grouped = new Map<string, number>();
              for (const r of message.reactions) grouped.set(r.emoji, (grouped.get(r.emoji) || 0) + 1);
              return Array.from(grouped.entries()).map(([emoji, count]) => {
                const mineReaction = message.reactions!.some((r) => r.isFromMe && r.emoji === emoji);
                return (
                  <button
                    key={emoji}
                    onClick={() => onReact(message.id, mineReaction ? "" : emoji)}
                    className={cn(
                      "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs shadow-sm ring-1 transition-colors",
                      mineReaction
                        ? "ring-amber-400 bg-amber-50 dark:bg-amber-500/20"
                        : t.isDark ? "ring-gray-700 bg-gray-800" : "ring-black/5 bg-white",
                    )}
                  >
                    {emoji}
                    {count > 1 && <span className="opacity-60">{count}</span>}
                  </button>
                );
              });
            })()}
          </div>
        )}

        {/* Reaction picker */}
        {showReactionPicker && (
          <div
            className={cn(
              "flex items-center gap-0.5 px-1.5 py-1 rounded-full shadow-lg ring-1 mt-1",
              t.isDark ? "bg-gray-800 ring-gray-700" : "bg-white ring-black/5",
            )}
          >
            {QUICK_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => onReact(message.id, emoji)}
                className={cn("w-8 h-8 flex items-center justify-center rounded-full text-lg transition-transform hover:scale-125", t.isDark ? "hover:bg-gray-700" : "hover:bg-gray-100")}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      {!mine && actions}
    </div>
  );
}

const MessageBubble = memo(MessageBubbleInner);
export default MessageBubble;
