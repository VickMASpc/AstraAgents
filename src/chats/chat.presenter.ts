import type { PersonaChatRecord } from "./chat.types.js";

export function formatChat(chat: PersonaChatRecord): string {
  return [`Chat: ${chat.title} (${chat.slug})`, `Status: ${chat.status}`].join("\n");
}
