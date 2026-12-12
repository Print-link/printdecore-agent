import { Avatar, IconButton } from "../../../components/ui";
import { ArrowLeft, Receipt, BarChart3, ShoppingBag } from "../../../components/icons";
import type { WhatsAppChat } from "../../../types/whatsapp";
import { useThemeClasses } from "../../../lib/theme";
import { cn } from "../../../lib/utils";
import LabelPicker from "./LabelPicker";
import { ConversationHeaderSkeleton } from "./skeletons";
import { chatSubtitle } from "./chatDisplay";

interface ConversationHeaderProps {
  chat: WhatsAppChat | undefined;
  chatId: string;
  isLoading: boolean;
  isTyping: boolean;
  hasLabels: boolean;
  hasPolls: boolean;
  hasCatalog: boolean;
  onBack: () => void;
  onShowQuote: () => void;
  onShowPoll: () => void;
  onShowCatalog: () => void;
}

export default function ConversationHeader({
  chat, chatId, isLoading, isTyping,
  hasLabels, hasPolls, hasCatalog,
  onBack, onShowQuote, onShowPoll, onShowCatalog,
}: ConversationHeaderProps) {
  const t = useThemeClasses();

  if (!chat && isLoading) return <ConversationHeaderSkeleton />;

  const subtitle = chat ? chatSubtitle(chat) : "";
  const toolBtn = cn(
    "inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors",
    t.isDark ? "text-gray-300 hover:bg-gray-700" : "text-gray-600 hover:bg-gray-100",
  );

  return (
    <header
      className={cn(
        "px-3 md:px-5 h-16 border-b flex items-center gap-3 shrink-0",
        t.isDark ? "bg-gray-800" : "bg-white",
        t.border,
      )}
    >
      <div className="md:hidden">
        <IconButton icon={ArrowLeft} onClick={onBack} label="Back to conversations" />
      </div>
      {chat && (
        <>
          <Avatar src={chat.pictureUrl} name={chat.name} size="md" />
          <div className="flex-1 min-w-0">
            <h3 className={cn("text-[15px] font-semibold leading-tight truncate", t.text)}>{chat.name}</h3>
            <div className="flex items-center gap-2 min-w-0 mt-0.5">
              {isTyping ? (
                <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">typing…</p>
              ) : (
                subtitle && <p className={cn("text-xs truncate", t.textSecondary)}>{subtitle}</p>
              )}
              {!chat.isGroup && hasLabels && !isTyping && <LabelPicker chatId={chatId} compact />}
            </div>
          </div>
          {!chat.isGroup && (
            <div className="flex items-center gap-1 shrink-0">
              {hasPolls && (
                <button onClick={onShowPoll} className={toolBtn} title="Send a poll">
                  <BarChart3 size={16} />
                  <span className="hidden lg:inline">Poll</span>
                </button>
              )}
              {hasCatalog && (
                <button onClick={onShowCatalog} className={toolBtn} title="Send your catalogue">
                  <ShoppingBag size={16} />
                  <span className="hidden lg:inline">Catalogue</span>
                </button>
              )}
              <button
                onClick={onShowQuote}
                className="ml-1 inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-400 px-3 text-sm font-semibold text-gray-900 shadow-sm transition-colors hover:bg-amber-500"
              >
                <Receipt size={16} />
                <span className="hidden sm:inline">Send quote</span>
              </button>
            </div>
          )}
        </>
      )}
    </header>
  );
}
