import { describe, expect, it, vi } from "vitest";

import { initializeDatabaseAt } from "../src/db/migrate.js";
import { createRepositories } from "../src/db/repositories/index.js";
import { ChatRepository } from "../src/chats/chat.repository.js";
import { ChatService } from "../src/chats/chat.service.js";
import { ContextExtractionService } from "../src/context/context.extractor.js";
import { ContextService } from "../src/context/context.service.js";
import { loadEnv } from "../src/config/env.js";
import { MemoryService } from "../src/memory/memory.service.js";
import { PersonaRepository } from "../src/personas/persona.repository.js";
import { PersonaRuntimeService } from "../src/personas/persona-runtime.service.js";
import { PersonaService } from "../src/personas/persona.service.js";
import { ProfileService } from "../src/profiles/profile.service.js";

function setup() {
  const client = initializeDatabaseAt(":memory:");
  const repositories = createRepositories(client.db);
  const user = repositories.users.upsert({ jidHash: "jid_user" });
  const env = loadEnv({
    NODE_ENV: "test",
    JID_HASH_SALT: "salt",
    ENABLE_AI_MEMORY_EXTRACTION: "true"
  });
  const googleAi = {
    generateText: vi.fn(async () => ({ text: "plain reply", model: "gemma" })),
    generateThinking: vi.fn(async () => ({ text: "deep reply", model: "gemma" }))
  };
  const personaService = new PersonaService(
    new PersonaRepository(client.db),
    repositories.pendingActions,
    { generateStructured: async () => { throw new Error("unused"); } } as never
  );
  const profileService = new ProfileService(repositories);
  profileService.ensureProfiles(user.id);
  const chatService = new ChatService(new ChatRepository(client.db));
  const contextService = new ContextService(repositories);
  const memoryService = new MemoryService(repositories);
  const extractor = new ContextExtractionService(env, {
    generateStructured: vi.fn(async () => ({
      text: "",
      model: "gemini",
      data: {
        facts: [{ content: "remember this", source: "ai", confidence: 50, sensitivity: "low", explicit: false }]
      }
    }))
  } as never);
  return {
    client,
    repositories,
    user,
    personaService,
    profileService,
    chatService,
    contextService,
    memoryService,
    runtime: new PersonaRuntimeService(
      personaService,
      chatService,
      googleAi as never,
      profileService,
      contextService,
      extractor,
      memoryService
    ),
    googleAi
  };
}

describe("persona runtime", () => {
  it("talk creates chat when missing and stores response", async () => {
    const { runtime, personaService, user, chatService } = setup();
    personaService.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Helper",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    const result = await runtime.talk({
      scope: "user",
      actorUserId: user.id,
      personaSlug: "helper",
      message: "hello"
    });
    expect(result.chat.title).toBe("hello");
    expect(chatService.messages(result.chat.id)).toHaveLength(2);
  });

  it("reply requires active chat", async () => {
    const { runtime, personaService, user } = setup();
    personaService.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Helper",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    await expect(runtime.reply({
      scope: "user",
      actorUserId: user.id,
      personaSlug: "helper",
      message: "hello"
    })).rejects.toThrow(/No active chat/);
  });

  it("context excludes disabled capabilities", async () => {
    const { runtime, personaService, user, profileService, repositories } = setup();
    const persona = personaService.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Helper",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    repositories.profiles.createProfileFact({
      ownerScope: "user",
      ownerUserId: user.id,
      fact: "Visible fact",
      source: "user",
      explicit: true
    });
    personaService.updateCapability(persona, "profileRead", false);
    await runtime.talk({
      scope: "user",
      actorUserId: user.id,
      personaSlug: "helper",
      message: "hello"
    });
    const used = profileService;
    void used;
    expect(repositories.contextUse.latestFor(user.id)?.usedContextJson).toContain('"profileFacts":[]');
  });

  it("deep thinking uses thinking model config", async () => {
    const { runtime, personaService, user, googleAi } = setup();
    const persona = personaService.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Thinker",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    personaService.updateCapability(persona, "thinking", "deep");
    await runtime.talk({
      scope: "user",
      actorUserId: user.id,
      personaSlug: "thinker",
      message: "hello"
    });
    expect(googleAi.generateThinking).toHaveBeenCalled();
  });

  it("memory write disabled prevents extraction", async () => {
    const { runtime, personaService, user, memoryService } = setup();
    const persona = personaService.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Quiet",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    personaService.updateCapability(persona, "userMemoryWrite", false);
    await runtime.talk({
      scope: "user",
      actorUserId: user.id,
      personaSlug: "quiet",
      message: "hello"
    });
    expect(memoryService.list({ scope: "user", ownerUserId: user.id }).items).toHaveLength(0);
  });

  it("archived persona refusal", async () => {
    const { runtime, personaService, user } = setup();
    const persona = personaService.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Gone",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    personaService.archive(persona);
    await expect(runtime.talk({
      scope: "user",
      actorUserId: user.id,
      personaSlug: "gone",
      message: "hello"
    })).rejects.toThrow(/Archived persona/);
  });

  it("context-used event and long reply chunking boundary", async () => {
    const { runtime, personaService, user, repositories, googleAi } = setup();
    googleAi.generateText = vi.fn(async () => ({ text: "x".repeat(7100), model: "gemma" }));
    personaService.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Chunker",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    const result = await runtime.talk({
      scope: "user",
      actorUserId: user.id,
      personaSlug: "chunker",
      message: "hello"
    });
    expect(repositories.contextUse.latestFor(user.id)).toBeDefined();
    expect(result.chunks).toHaveLength(3);
  });
});
