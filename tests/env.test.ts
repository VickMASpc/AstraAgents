import { describe, expect, it } from "vitest";

import { createSafeEnvSummary, loadEnv, parseBooleanEnv, parseOwnerNumbers, parsePositiveIntEnv } from "../src/config/env.js";

describe("env parsing", () => {
  it("parses booleans", () => {
    expect(parseBooleanEnv("true")).toBe(true);
    expect(parseBooleanEnv("0")).toBe(false);
    expect(parseBooleanEnv(true)).toBe(true);
  });

  it("parses positive integers", () => {
    expect(parsePositiveIntEnv("30")).toBe(30);
    expect(parsePositiveIntEnv(7)).toBe(7);
  });

  it("parses owner numbers", () => {
    expect(parseOwnerNumbers("5511999999999, 5511888888888")).toEqual(["5511999999999", "5511888888888"]);
  });

  it("allows empty Gemini API key in test env", () => {
    const env = loadEnv({
      NODE_ENV: "test",
      JID_HASH_SALT: "salt"
    });

    expect(env.NODE_ENV).toBe("test");
    expect(env.GEMINI_API_KEY).toBe("");
  });

  it("creates a safe summary without secrets", () => {
    const env = loadEnv({
      NODE_ENV: "test",
      JID_HASH_SALT: "salt",
      WHATSAPP_AUTH_DIR: "./data/wa-auth",
      OWNER_NUMBERS: "5511999999999",
      GEMINI_API_KEY: "secret-key"
    });

    const summary = createSafeEnvSummary(env);

    expect(summary["GEMINI_API_KEY"]).toBe("[REDACTED]");
    expect(summary["OWNER_NUMBERS"]).toEqual(["[REDACTED]"]);
    expect(summary["WHATSAPP_AUTH_DIR"]).toBe("[REDACTED]");
  });
});
