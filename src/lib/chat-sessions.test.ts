import { describe, expect, it } from "vitest";
import { MAX_SAVED_CHATS, archiveChat, chatTitle, expireSessions, type ChatSession } from "./chat-sessions";
import type { ChatMessage } from "./companion";

const msg = (role: ChatMessage["role"], text: string, createdAt?: string): ChatMessage => ({
  id: Math.random().toString(36).slice(2),
  role,
  text,
  ...(createdAt ? { createdAt } : {}),
});

describe("chat sessions", () => {
  it("titles a chat from the first student question", () => {
    expect(chatTitle([msg("companion", "Hello"), msg("student", "  Explain   osmosis "), msg("student", "More")])).toBe("Explain osmosis");
    expect(chatTitle([])).toBe("Chat");
    expect(chatTitle([msg("student", "a".repeat(80))])).toHaveLength(58);
  });

  it("ignores empty chats and puts the newest first", () => {
    const one = archiveChat([], [msg("student", "First chat")], new Date("2026-01-01T00:00:00Z"));
    expect(one).toHaveLength(1);
    const two = archiveChat(one, [msg("student", "Second chat")], new Date("2026-01-02T00:00:00Z"));
    expect(two.map((s) => s.title)).toEqual(["Second chat", "First chat"]);
    expect(archiveChat(two, [])).toBe(two);
  });

  it("keeps at most MAX_SAVED_CHATS chats", () => {
    let sessions: ChatSession[] = [];
    for (let i = 0; i < MAX_SAVED_CHATS + 5; i++) sessions = archiveChat(sessions, [msg("student", `Chat ${i}`)]);
    expect(sessions).toHaveLength(MAX_SAVED_CHATS);
    expect(sessions[0]?.title).toBe(`Chat ${MAX_SAVED_CHATS + 4}`);
  });

  it("drops old messages and chats emptied by retention", () => {
    const now = new Date("2026-12-30T00:00:00Z");
    const sessions: ChatSession[] = [
      { id: "old", title: "Old", updatedAt: "2025-01-01T00:00:00Z", messages: [msg("student", "old", "2025-01-01T00:00:00Z")] },
      { id: "mixed", title: "Mixed", updatedAt: "2026-12-01T00:00:00Z", messages: [msg("student", "old", "2025-01-01T00:00:00Z"), msg("student", "new", "2026-12-01T00:00:00Z")] },
    ];
    const kept = expireSessions(sessions, 6, now);
    expect(kept.map((s) => s.id)).toEqual(["mixed"]);
    expect(kept[0]?.messages.map((m) => m.text)).toEqual(["new"]);
    expect(expireSessions(sessions, undefined, now)).toBe(sessions);
  });
});
