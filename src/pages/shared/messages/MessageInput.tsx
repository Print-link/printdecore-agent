import { useRef, useEffect } from "react";
import { Send, Reply, X, Spinner } from "../../../components/icons";
import type { WhatsAppMessage } from "../../../types/whatsapp";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import QuickReplyPicker from "./QuickReplyPicker";

interface MessageInputProps {
  messageText: string;
  isSending: boolean;
  replyingTo: WhatsAppMessage | null;
  hasQuickReplies: boolean;
  onMessageChange: (text: string) => void;
  onSend: () => void;
  onCancelReply: () => void;
  onTyping: () => void;
}

export default function MessageInput({
  messageText, isSending, replyingTo, hasQuickReplies,
  onMessageChange, onSend, onCancelReply, onTyping,
}: MessageInputProps) {
  const t = useThemeClasses();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea as content grows
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [messageText]);

  const handleKeyPress = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <>
      <div className={cn("px-3 md:px-5 py-3 border-t", t.isDark ? "bg-gray-800" : "bg-white", t.border)}>
        <div
          className={cn(
            "mx-auto max-w-4xl rounded-2xl ring-1 transition-shadow focus-within:ring-2 focus-within:ring-amber-400",
            t.isDark ? "bg-gray-900 ring-gray-700" : "bg-gray-50 ring-gray-200",
          )}
        >
          {/* Reply preview */}
          {replyingTo && (
            <div className="px-2 pt-2">
              <div className={cn("flex items-center gap-3 px-3 py-2 rounded-xl border-l-[3px] border-amber-400", t.isDark ? "bg-gray-800" : "bg-white ring-1 ring-black/5")}>
                <Reply size={14} className="text-amber-500 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className={cn("text-xs font-semibold", t.isDark ? "text-amber-300" : "text-amber-700")}>
                    Replying to {replyingTo.isFromMe ? "yourself" : replyingTo.contactName || "customer"}
                  </p>
                  <p className={cn("text-xs truncate", t.textSecondary)}>
                    {replyingTo.hasMedia && !replyingTo.body ? "Attachment" : replyingTo.body}
                  </p>
                </div>
                <button onClick={onCancelReply} aria-label="Cancel reply" className={cn("p-1 rounded-full flex-shrink-0", t.isDark ? "hover:bg-gray-700" : "hover:bg-gray-100")}>
                  <X size={14} className={t.textSecondary} />
                </button>
              </div>
            </div>
          )}

          <div className="flex items-end gap-1.5 p-1.5">
            {hasQuickReplies && (
              <QuickReplyPicker
                onSelect={(text) => {
                  onMessageChange(text);
                  textareaRef.current?.focus();
                }}
              />
            )}
            <textarea
              ref={textareaRef}
              value={messageText}
              onChange={(e) => {
                onMessageChange(e.target.value);
                if (e.target.value.trim()) onTyping();
              }}
              onKeyDown={handleKeyPress}
              placeholder={replyingTo ? "Write your reply" : "Write a message"}
              aria-label="Message"
              rows={1}
              className={cn(
                "flex-1 min-h-[40px] bg-transparent px-2.5 py-2 text-sm resize-none border-0 focus:outline-none focus:ring-0 overflow-y-auto",
                t.isDark ? "text-gray-100 placeholder-gray-500" : "text-gray-900 placeholder-gray-400",
              )}
            />
            <button
              onClick={onSend}
              disabled={!messageText.trim() || isSending}
              aria-label="Send message"
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-xl transition-all shrink-0",
                messageText.trim() && !isSending
                  ? "bg-amber-400 text-gray-900 hover:bg-amber-500 shadow-sm"
                  : t.isDark ? "bg-gray-800 text-gray-600" : "bg-gray-200/70 text-gray-400",
              )}
            >
              {isSending ? <Spinner size="xs" /> : <Send size={17} />}
            </button>
          </div>
        </div>
        <p className={cn("hidden md:block mx-auto max-w-4xl mt-1.5 px-1 text-[11px]", t.textTertiary)}>
          Enter to send · Shift + Enter for a new line
        </p>
      </div>
    </>
  );
}
