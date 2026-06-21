import { describe, expect, it, vi } from "vitest";

import { ChatRepository } from "../src/chats/chat.repository.js";
import { ChatService } from "../src/chats/chat.service.js";
import { loadEnv } from "../src/config/env.js";
import { initializeDatabaseAt } from "../src/db/migrate.js";
import { createRepositories } from "../src/db/repositories/index.js";
import { DeepResearchService } from "../src/research/deep-research.service.js";
import { ResearchService } from "../src/research/research.service.js";
import { PersonaRepository } from "../src/personas/persona.repository.js";
import { PersonaService } from "../src/personas/persona.service.js";

function setup(overrides?: { ENABLE_GOOGLE_SEARCH?: boolean }) {
  const client = initializeDatabaseAt(":memory:");
  const repositories = createRepositories(client.db);
  const user = repositories.users.upsert({ jidHash: "jid_user" });
  const env = loadEnv({
    NODE_ENV: "test",
    JID_HASH_SALT: "salt",
    GOOGLE_AI_API_KEY: "",
    ENABLE_GOOGLE_SEARCH: "true",
    ...(overrides?.ENABLE_GOOGLE_SEARCH !== undefined
      ? { ENABLE_GOOGLE_SEARCH: overrides.ENABLE_GOOGLE_SEARCH ? "true" : "false" }
      : {})
  });
  const googleAi = {
    generateStructured: vi.fn(async ({ systemInstruction }: { systemInstruction?: string }) => {
      if (systemInstruction?.includes("Create a structured research plan")) {
        return { data: { questions: ["Q1"] }, text: "", model: "gemini" };
      }
      if (systemInstruction?.includes("Audit confidence")) {
        return { data: { confidence: "medium", sourceQuality: "good", issues: [] }, text: "", model: "gemini" };
      }
      return {
        data: {
          report: "Concise report",
          sources: [{ title: "Source A", url: "https://example.com/a", snippet: "A" }]
        },
        text: "",
        model: "gemini"
      };
    }),
    generateWithGoogleSearch: vi.fn(async () => ({ text: "Grounded result", model: "gemini" })),
    generateText: vi.fn(async () => ({ text: "Final report", model: "gemini" }))
  };
  const personaService = new PersonaService(
    new PersonaRepository(client.db),
    repositories.pendingActions,
    googleAi as never
  );
  const chatService = new ChatService(new ChatRepository(client.db));
  return {
    client,
    repositories,
    user,
    env,
    googleAi,
    personaService,
    chatService,
    researchService: new ResearchService(env, repositories, googleAi as never, personaService, chatService),
    deepResearchService: new DeepResearchService(env, repositories, googleAi as never, personaService, chatService)
  };
}

describe("research", () => {
  it("search disabled by persona", async () => {
    const { researchService, personaService, user } = setup();
    const persona = personaService.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "No Search",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    personaService.updateCapability(persona, "search", false);
    await expect(researchService.research({
      scope: "user",
      actorUserId: user.id,
      topic: "topic"
    })).rejects.toThrow(/does not allow search/);
  });

  it("global search disabled", async () => {
    const { researchService, user } = setup({ ENABLE_GOOGLE_SEARCH: false });
    await expect(researchService.research({
      scope: "user",
      actorUserId: user.id,
      topic: "topic"
    })).rejects.toThrow(/Global search is disabled/);
  });

  it("research stores report and sources", async () => {
    const { researchService, repositories, user } = setup();
    const result = await researchService.research({
      scope: "user",
      actorUserId: user.id,
      topic: "topic"
    });
    expect(result.report).toBe("Concise report");
    const chat = researchService.ensureResearchContext({ scope: "user", actorUserId: user.id }).chat;
    expect(repositories.research.latestSourcesByChat(chat.id)).toHaveLength(1);
  });

  it("deepresearch stores run and artifacts", async () => {
    const { deepResearchService, repositories, user } = setup();
    const result = await deepResearchService.run({
      scope: "user",
      actorUserId: user.id,
      topic: "topic"
    });
    expect(result.report).toBe("Final report");
    expect(repositories.research.listArtifacts(result.runId)).toHaveLength(4);
  });

  it("failed stage produces safe failure", async () => {
    const { repositories, env, personaService, chatService, user } = setup();
    const googleAi = {
      generateStructured: vi.fn(async () => {
        throw new Error("raw stack trace");
      })
    };
    const service = new DeepResearchService(env, repositories, googleAi as never, personaService, chatService);
    await expect(service.run({
      scope: "user",
      actorUserId: user.id,
      topic: "topic"
    })).rejects.toThrow(/partial failure record/);
  });

  it("sources returns latest and does not fabricate", async () => {
    const { researchService, user } = setup();
    await researchService.research({
      scope: "user",
      actorUserId: user.id,
      topic: "topic"
    });
    const chat = researchService.ensureResearchContext({ scope: "user", actorUserId: user.id }).chat;
    const sources = researchService.latestSources(chat.id);
    expect(sources[0]?.url).toBe("https://example.com/a");
    expect(JSON.stringify(sources)).not.toContain("fabricated");
  });
});
