import type { ChatMessage } from "./companion";
import { newId } from "./planner";
import { expireChats } from "./study-privacy";

/** A finished Companion chat kept so the student can open it again later. */
export interface ChatSession {
  id: string;
  title: string;
  /** When the chat was last used, as an ISO date string. */
  updatedAt: string;
  messages: ChatMessage[];
}

/** Oldest saved chats are dropped beyond this many. */
export const MAX_SAVED_CHATS = 50;

/** Short label for a chat: the first question the student asked. */
export function chatTitle(messages: ChatMessage[]): string {
  const first = messages.find((m) => m.role === "student")?.text ?? messages[0]?.text ?? "";
  const clean = first.replace(/\s+/g, " ").trim();
  if (!clean) return "Chat";
  return clean.length > 60 ? `${clean.slice(0, 57)}…` : clean;
}

/** Moves a non-empty chat into the saved list, newest first. */
export function archiveChat(
  sessions: ChatSession[],
  messages: ChatMessage[],
  now = new Date(),
): ChatSession[] {
  if (!messages.length) return sessions;
  const session: ChatSession = {
    id: newId("chat"),
    title: chatTitle(messages),
    updatedAt: now.toISOString(),
    messages,
  };
  return [session, ...sessions.filter((s) => s.id !== session.id)].slice(0, MAX_SAVED_CHATS);
}

/** Applies the chat-retention months to saved chats. Chats with no message left are dropped. */
export function expireSessions(
  sessions: ChatSession[],
  months: number | undefined,
  now: Date,
): ChatSession[] {
  if (!months || ![3, 6, 12].includes(months)) return sessions;
  return sessions
    .map((s) => {
      const messages = expireChats(s.messages, months, now);
      return messages.length === s.messages.length ? s : { ...s, messages };
    })
    .filter((s) => s.messages.length > 0);
}
