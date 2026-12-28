import { useRef, useEffect, useMemo, useState, useLayoutEffect } from "react";
import { format, isToday, isYesterday, isThisYear } from "date-fns";
import { EmptyState } from "../../../components/ui";
import { ChevronDown } from "../../../components/icons";
import type { WhatsAppMessage } from "../../../types/whatsapp";
import type { WhatsAppQuote } from "../../../services/api/whatsappQuotes";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import { MessagesSkeleton } from "./skeletons";
import MessageBubble from "./MessageBubble";
import { findQuoteForMessage } from "./useChatQuotes";

interface MessageListProps {
  chatId: string;
  chatMessages: WhatsAppMessage[];
  isLoading: boolean;
  isGroup: boolean;
  quotes: WhatsAppQuote[];
  /** This chat's quotes are known (from cache or the server) */
  quotesReady: boolean;
  reactionPickerMsgId: string | null;
  downloadingFile: Set<string>;
  loadingMedia: Set<string>;
  failedMedia: Set<string>;
  onReply: (msg: WhatsAppMessage) => void;
  onReact: (msgId: string, emoji: string) => void;
  onToggleReactionPicker: (msgId: string) => void;
  onSaveFile: (url: string, filename: string, msgId: string) => void;
  onDownloadMedia: (msgId: string) => void;
  onLoadMedia: (msgId: string) => void;
}

/** Messages from the same person less than this far apart are drawn as one run */
const RUN_GAP_MS = 5 * 60 * 1000;

function dayLabel(date: Date): string {
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return isThisYear(date) ? format(date, "EEEE, d MMMM") : format(date, "d MMMM yyyy");
}

function groupMessagesByDate(messages: WhatsAppMessage[]) {
  const groups: { key: string; label: string; messages: WhatsAppMessage[] }[] = [];
  for (const msg of messages) {
    const date = new Date(msg.timestamp);
    const key = format(date, "yyyy-MM-dd");
    const last = groups[groups.length - 1];
    if (last?.key === key) last.messages.push(msg);
    else groups.push({ key, label: dayLabel(date), messages: [msg] });
  }
  return groups;
}

function senderOf(msg: WhatsAppMessage): string {
  return msg.isFromMe ? "me" : msg.from || msg.contactName || "them";
}

export default function MessageList({
  chatId, chatMessages, isLoading, isGroup, quotes, quotesReady, reactionPickerMsgId,
  downloadingFile, loadingMedia, failedMedia,
  onReply, onReact, onToggleReactionPicker, onSaveFile, onDownloadMedia, onLoadMedia,
}: MessageListProps) {
  const t = useThemeClasses();
  const scrollRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const prevCountRef = useRef(0);
  const [nearBottom, setNearBottom] = useState(true);

  // Jump to the newest message when a chat opens
  useLayoutEffect(() => {
    prevCountRef.current = 0;
    setNearBottom(true);
  }, [chatId]);

  // New messages: follow them if the reader is at the bottom
  useEffect(() => {
    const count = chatMessages.length;
    if (count === 0) return;
    const firstLoad = prevCountRef.current === 0;
    if (firstLoad) {
      endRef.current?.scrollIntoView({ block: "end" });
    } else if (count > prevCountRef.current && nearBottom) {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
    prevCountRef.current = count;
  }, [chatMessages.length, nearBottom]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setNearBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 160);
  };

  const days = useMemo(() => groupMessagesByDate(chatMessages), [chatMessages]);

  return (
    <div className="relative flex-1 min-h-0">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className={cn(
          "h-full overflow-y-auto px-3 md:px-8 py-4",
          t.isDark ? "bg-gray-900" : "bg-[#F6F5F2]",
        )}
      >
        {isLoading && chatMessages.length === 0 ? (
          <MessagesSkeleton />
        ) : chatMessages.length === 0 ? (
          <EmptyState art="messages" title="No messages yet" />
        ) : (
          <div className="mx-auto max-w-4xl">
            {days.map((day) => (
              <section key={day.key} aria-label={day.label}>
                <div className="sticky top-0 z-10 flex justify-center py-2">
                  <span
                    className={cn(
                      "px-3 py-1 rounded-full text-[11px] font-semibold shadow-sm ring-1 backdrop-blur",
                      t.isDark ? "bg-gray-800/90 text-gray-300 ring-gray-700" : "bg-white/90 text-gray-600 ring-black/5",
                    )}
                  >
                    {day.label}
                  </span>
                </div>
                {day.messages.map((msg, i) => {
                  const prev = day.messages[i - 1];
                  const next = day.messages[i + 1];
                  const isFirstInGroup =
                    !prev || senderOf(prev) !== senderOf(msg) || msg.timestamp - prev.timestamp > RUN_GAP_MS;
                  const isLastInGroup =
                    !next || senderOf(next) !== senderOf(msg) || next.timestamp - msg.timestamp > RUN_GAP_MS;
                  return (
                    <MessageBubble
                      key={msg.id}
                      message={msg}
                      quote={msg.body?.startsWith("📋 *QUOTE*") ? findQuoteForMessage(quotes, msg.id, msg.body) : undefined}
                      quotesReady={quotesReady}
                      showSender={isGroup && isFirstInGroup}
                      isFirstInGroup={isFirstInGroup}
                      isLastInGroup={isLastInGroup}
                      showReactionPicker={reactionPickerMsgId === msg.id}
                      downloadingFile={downloadingFile.has(msg.id)}
                      loadingMedia={loadingMedia.has(msg.id)}
                      mediaFailed={failedMedia.has(msg.id)}
                      onReply={onReply}
                      onReact={onReact}
                      onToggleReactionPicker={onToggleReactionPicker}
                      onSaveFile={onSaveFile}
                      onDownloadMedia={onDownloadMedia}
                      onLoadMedia={onLoadMedia}
                    />
                  );
                })}
              </section>
            ))}
          </div>
        )}
        <div ref={endRef} className="h-2" />
      </div>

      {!nearBottom && chatMessages.length > 0 && (
        <button
          onClick={() => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" })}
          aria-label="Jump to latest message"
          className={cn(
            "absolute bottom-4 right-4 md:right-8 flex h-10 w-10 items-center justify-center rounded-full shadow-lg ring-1 transition-transform hover:scale-105",
            t.isDark ? "bg-gray-800 text-gray-200 ring-gray-700" : "bg-white text-gray-700 ring-black/5",
          )}
        >
          <ChevronDown size={18} />
        </button>
      )}
    </div>
  );
}
