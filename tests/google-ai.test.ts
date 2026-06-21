import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { GenerateContentResponse } from "@google/genai";

import { loadEnv } from "../src/config/env.js";
import { GoogleAiService } from "../src/google-ai/google-ai.service.js";

function createLogger() {
  return {
    raw: {} as never,
    child: () => createLogger(),
    fatal: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    trace: vi.fn()
  };
}

function createResponse(partial: Record<string, unknown>): GenerateContentResponse {
  return partial as unknown as GenerateContentResponse;
}

describe("GoogleAiService", () => {
  const env = loadEnv({
    NODE_ENV: "test",
    JID_HASH_SALT: "salt",
    GOOGLE_AI_API_KEY: "",
    GOOGLE_AI_MAIN_MODEL: "gemma-4-31b-it",
    GOOGLE_AI_THINKING_MODEL: "gemma-4-31b-it",
    GOOGLE_AI_SEARCH_MODEL: "gemini-3.5-flash",
    GOOGLE_AI_CODE_MODEL: "gemini-3.5-flash",
    GOOGLE_AI_STRUCTURED_MODEL: "gemini-3.5-flash"
  });

  it("selects the correct model", async () => {
    const generateContent = vi.fn(async () => createResponse({ text: "ok" }));
    const service = new GoogleAiService({
      env,
      logger: createLogger(),
      client: { models: { generateContent } } as never
    });

    await service.generateWithGoogleSearch({
      feature: "search",
      prompt: "search"
    });

    const firstArg = (generateContent.mock.calls as unknown as unknown[][])[0]?.[0];
    expect((firstArg as unknown as Record<string, unknown>)).toMatchObject({
      model: "gemini-3.5-flash"
    });
  });

  it("passes systemInstruction", async () => {
    const generateContent = vi.fn(async () => createResponse({ text: "ok" }));
    const service = new GoogleAiService({
      env,
      logger: createLogger(),
      client: { models: { generateContent } } as never
    });

    await service.generateText({
      feature: "summary",
      prompt: "hello",
      systemInstruction: "be strict"
    });

    const firstArg = (generateContent.mock.calls as unknown as unknown[][])[0]?.[0];
    expect((firstArg as unknown as Record<string, unknown>)).toMatchObject({
      config: expect.objectContaining({
        systemInstruction: "be strict"
      })
    });
  });

  it("uses high thinking config", async () => {
    const generateContent = vi.fn(async () => createResponse({ text: "ok" }));
    const service = new GoogleAiService({
      env,
      logger: createLogger(),
      client: { models: { generateContent } } as never
    });

    await service.generateThinking({
      feature: "thinking",
      prompt: "think"
    });

    const firstArg = (generateContent.mock.calls as unknown as unknown[][])[0]?.[0];
    expect((firstArg as unknown as Record<string, unknown>)).toMatchObject({
      config: expect.objectContaining({
        thinkingConfig: expect.objectContaining({
          thinkingLevel: "HIGH"
        })
      })
    });
  });

  it("adds search tool config", async () => {
    const generateContent = vi.fn(async () => createResponse({ text: "ok" }));
    const service = new GoogleAiService({
      env,
      logger: createLogger(),
      client: { models: { generateContent } } as never
    });

    await service.generateWithGoogleSearch({
      feature: "search",
      prompt: "search"
    });

    const firstArg = (generateContent.mock.calls as unknown as unknown[][])[0]?.[0];
    expect((firstArg as unknown as Record<string, unknown>)).toMatchObject({
      config: expect.objectContaining({
        tools: [{ googleSearch: {} }]
      })
    });
  });

  it("adds code tool config", async () => {
    const generateContent = vi.fn(async () => createResponse({ text: "ok", codeExecutionResult: "2" }));
    const service = new GoogleAiService({
      env,
      logger: createLogger(),
      client: { models: { generateContent } } as never
    });

    await service.generateWithCodeExecution({
      feature: "code",
      prompt: "code"
    });

    const firstArg = (generateContent.mock.calls as unknown as unknown[][])[0]?.[0];
    expect((firstArg as unknown as Record<string, unknown>)).toMatchObject({
      config: expect.objectContaining({
        tools: [{ codeExecution: {} }]
      })
    });
  });

  it("parses structured output", async () => {
    const generateContent = vi.fn(async () => createResponse({ text: '{"name":"Ada"}' }));
    const service = new GoogleAiService({
      env,
      logger: createLogger(),
      client: { models: { generateContent } } as never
    });

    const result = await service.generateStructured({
      feature: "structured",
      prompt: "json",
      schema: z.object({
        name: z.string()
      })
    });

    expect(result.data).toEqual({ name: "Ada" });
  });

  it("fails validation for invalid structured output", async () => {
    const generateContent = vi.fn(async () => createResponse({ text: '{"age":"bad"}' }));
    const service = new GoogleAiService({
      env,
      logger: createLogger(),
      client: { models: { generateContent } } as never
    });

    await expect(
      service.generateStructured({
        feature: "structured",
        prompt: "json",
        schema: z.object({
          age: z.number()
        })
      })
    ).rejects.toThrow();
  });

  it("retries retryable failures", async () => {
    const generateContent = vi
      .fn()
      .mockRejectedValueOnce({ status: 429, message: "limit" })
      .mockResolvedValueOnce(createResponse({ text: "ok" }));
    const service = new GoogleAiService({
      env,
      logger: createLogger(),
      client: { models: { generateContent } } as never
    });

    const result = await service.generateText({
      feature: "summary",
      prompt: "hello"
    });

    expect(result.text).toBe("ok");
    expect(generateContent).toHaveBeenCalledTimes(2);
  });

  it("times out with abort controller", async () => {
    const generateContent = vi.fn(
      ({ abortSignal }: { abortSignal?: AbortSignal }) =>
        new Promise((_, reject) => {
          abortSignal?.addEventListener("abort", () => reject(new Error("timed out")));
        })
    );
    const service = new GoogleAiService({
      env,
      logger: createLogger(),
      client: { models: { generateContent } } as never
    });

    await expect(
      service.generateText({
        feature: "summary",
        prompt: "hello",
        timeoutMs: 5,
        maxRetries: 0
      })
    ).rejects.toThrow();
  });

  it("sanitizes error logging", async () => {
    const logger = createLogger();
    const generateContent = vi.fn(async () => {
      throw { status: 500, message: "raw 5511999999999@s.whatsapp.net" };
    });
    const service = new GoogleAiService({
      env,
      logger,
      client: { models: { generateContent } } as never
    });

    await expect(
      service.generateText({
        feature: "summary",
        prompt: "hello",
        maxRetries: 0
      })
    ).rejects.toThrow();

    expect(logger.error).toHaveBeenCalled();
    expect(JSON.stringify(logger.error.mock.calls[0])).not.toContain("5511999999999@s.whatsapp.net");
  });

  it("persists usage metadata", async () => {
    const usageStore = {
      recordUsage: vi.fn()
    };
    const generateContent = vi.fn(async () => ({
      text: "ok",
      usageMetadata: {
        promptTokenCount: 2,
        candidatesTokenCount: 3,
        totalTokenCount: 5
      }
    }));
    const service = new GoogleAiService({
      env,
      logger: createLogger(),
      client: { models: { generateContent } } as never,
      usageStore
    });

    await service.generateText({
      feature: "summary",
      prompt: "hello",
      userHash: "jid_a",
      groupHash: "jid_b"
    });

    expect(usageStore.recordUsage).toHaveBeenCalled();
  });
});
