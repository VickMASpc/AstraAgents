import { describe, expect, it } from "vitest";

import { createSafeEnvSummary, loadEnv, parseBooleanEnv, parseOwnerNumbers, parsePositiveIntEnv } from "../src/config/env.js";

describe("env parsing", () => {
  it("parses a valid environment payload", () => {
    const env = loadEnv({
      NODE_ENV: "production",
      BOT_PREFIX: "!",
      JID_HASH_SALT: "salt",
      GOOGLE_AI_API_KEY: "live-key"
    });

    expect(env.NODE_ENV).toBe("production");
    expect(env.GOOGLE_AI_API_KEY).toBe("live-key");
  });

  it("parses booleans", () => {
    expect(parseBooleanEnv("true")).toBe(true);
    expect(parseBooleanEnv("0")).toBe(false);
    expect(parseBooleanEnv(true)).toBe(true);
  });

  it("rejects invalid booleans", () => {
    expect(() => parseBooleanEnv("sometimes")).toThrow(/Invalid boolean value/);
  });

  it("parses positive integers", () => {
    expect(parsePositiveIntEnv("30")).toBe(30);
    expect(parsePositiveIntEnv(7)).toBe(7);
  });

  it("parses owner numbers", () => {
    expect(parseOwnerNumbers("5511999999999, 5511888888888")).toEqual(["5511999999999", "5511888888888"]);
  });

  it("allows empty Google AI API key in test env", () => {
    const env = loadEnv({
      NODE_ENV: "test",
      JID_HASH_SALT: "salt"
    });

    expect(env.NODE_ENV).toBe("test");
    expect(env.GOOGLE_AI_API_KEY).toBe("");
  });

  it("requires the Google AI API key outside test env", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "development",
        JID_HASH_SALT: "salt",
        GOOGLE_AI_API_KEY: ""
      })
    ).toThrow(/GOOGLE_AI_API_KEY is required outside test environments/);
  });

  it("creates a safe summary without secrets", () => {
    const env = loadEnv({
      NODE_ENV: "test",
      JID_HASH_SALT: "salt",
      WHATSAPP_AUTH_DIR: "./data/wa-auth",
      OWNER_NUMBERS: "5511999999999",
      GOOGLE_AI_API_KEY: "secret-key"
    });

    const summary = createSafeEnvSummary(env);

    expect(summary["GOOGLE_AI_API_KEY"]).toBe("[REDACTED]");
    expect(summary["OWNER_NUMBERS"]).toEqual(["[REDACTED]"]);
    expect(summary["WHATSAPP_AUTH_DIR"]).toBe("[REDACTED]");
  });
});
