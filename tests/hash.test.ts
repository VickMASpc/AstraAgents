import { describe, expect, it } from "vitest";

import { hashJid } from "../src/security/hash.js";

describe("hashJid", () => {
  it("is deterministic for the same salt", () => {
    const first = hashJid("5511999999999@s.whatsapp.net", "salt");
    const second = hashJid("5511999999999@s.whatsapp.net", "salt");

    expect(first).toBe(second);
    expect(first.startsWith("jid_")).toBe(true);
  });

  it("changes when the salt changes", () => {
    expect(hashJid("5511999999999@s.whatsapp.net", "salt-a")).not.toBe(
      hashJid("5511999999999@s.whatsapp.net", "salt-b")
    );
  });
});
