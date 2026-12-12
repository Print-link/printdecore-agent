import { format, isToday, isYesterday, differenceInCalendarDays, formatDistanceToNowStrict } from "date-fns";
import type { WhatsAppChat } from "../../../types/whatsapp";

/** "13:44", "Yesterday", "Monday" or "03/12/26" — the way chat apps label the last message */
export function chatListTime(timestamp?: number): string {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  if (isToday(date)) return format(date, "HH:mm");
  if (isYesterday(date)) return "Yesterday";
  if (differenceInCalendarDays(new Date(), date) < 7) return format(date, "EEEE");
  return format(date, "dd/MM/yy");
}

/** Phone number for a chat whose id is a phone number, written as +233 24 123 4567 */
export function chatPhone(chatId: string): string | null {
  if (!/@(s\.whatsapp\.net|c\.us)$/.test(chatId)) return null;
  const digits = chatId.split("@")[0].split(":")[0];
  if (!/^\d{8,15}$/.test(digits)) return null;
  return `+${digits}`;
}

/** Line under the name in the chat header */
export function chatSubtitle(chat: WhatsAppChat): string {
  if (chat.isGroup) return "Group";
  const phone = chatPhone(chat.id);
  if (phone && phone !== chat.name) return phone;
  return "WhatsApp";
}

/** Message text without WhatsApp's *bold* / _italic_ / ~strike~ markers, on one line */
export function plainPreview(body: string): string {
  return body
    .replace(/[*_~]([^*_~\n]+)[*_~]/g, "$1")
    .replace(/\s*\n+\s*/g, " ")
    .trim();
}

/** "just now", "3 minutes ago" */
export function timeAgo(date: string | number | Date): string {
  const d = new Date(date);
  if (Date.now() - d.getTime() < 60_000) return "just now";
  return formatDistanceToNowStrict(d, { addSuffix: true });
}
