import { describe, expect, it } from "vitest";

import { redactObjectDeep, safeRedactValue } from "../src/security/redaction.js";

describe("redaction", () => {
  it("redacts secrets and raw jids", () => {
    expect(safeRedactValue("5511999999999@s.whatsapp.net")).toBe("[REDACTED]");
    expect(safeRedactValue("secret-key", "GEMINI_API_KEY")).toBe("[REDACTED]");
  });

  it("redacts nested objects", () => {
    const input = {
      apiKey: "abc",
      nested: {
        jid: "5511999999999@s.whatsapp.net"
      }
    };

    expect(redactObjectDeep(input)).toEqual({
      apiKey: "[REDACTED]",
      nested: {
        jid: "[REDACTED]"
      }
    });
  });
});
