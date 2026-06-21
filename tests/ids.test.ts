import { describe, expect, it } from "vitest";

import { createChatId, createPersonaId, createUserId } from "../src/utils/ids.js";

describe("id generation", () => {
  it("uses stable prefixes and uuid-shaped suffixes", () => {
    expect(createUserId()).toMatch(/^usr_[a-f0-9]{32}$/);
    expect(createPersonaId()).toMatch(/^per_[a-f0-9]{32}$/);
    expect(createChatId()).toMatch(/^chat_[a-f0-9]{32}$/);
  });
});
