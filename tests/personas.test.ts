import { describe, expect, it, vi } from "vitest";

import { createPersonaCommands } from "../src/commands/persona.commands.js";
import { initializeDatabaseAt } from "../src/db/migrate.js";
import { createRepositories } from "../src/db/repositories/index.js";
import { GoogleAiService } from "../src/google-ai/google-ai.service.js";
import { loadEnv } from "../src/config/env.js";
import { formatPersona } from "../src/personas/persona.presenter.js";
import { PersonaRepository } from "../src/personas/persona.repository.js";
import { PersonaService } from "../src/personas/persona.service.js";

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

function setup() {
  const client = initializeDatabaseAt(":memory:");
  const repositories = createRepositories(client.db);
  const user = repositories.users.upsert({ jidHash: "jid_user" });
  const group = repositories.groups.upsert({ jidHash: "jid_group" });
  const env = loadEnv({
    NODE_ENV: "test",
    JID_HASH_SALT: "salt",
    GOOGLE_AI_API_KEY: "",
    GOOGLE_AI_PERSONA_DRAFT_MODEL: "gemini-3.5-flash",
    GOOGLE_AI_STRUCTURED_MODEL: "gemini-3.5-flash"
  });
  const googleAi = new GoogleAiService({
    env,
    logger: createLogger(),
    client: {
      models: {
        generateContent: vi.fn(async () => ({
          text: JSON.stringify({
            name: "Research Analyst",
            description: "Reviews code and plans refactors.",
            systemInstruction: "Be direct and architectural.",
            defaultTone: "direct",
            capabilities: {
              chatHistory: true,
              profileRead: true,
              userMemoryRead: true,
              groupMemoryRead: true,
              userMemoryWrite: true,
              groupMemoryWrite: false,
              thinking: "standard"
            },
            memoryPermissions: {
              userScope: "normal",
              groupScope: "minimal"
            },
            examplePrompts: ["Review this diff", "Plan a refactor"]
          })
        }))
      }
    } as never
  });
  return {
    client,
    repositories,
    user,
    group,
    service: new PersonaService(new PersonaRepository(client.db), repositories.pendingActions, googleAi)
  };
}

describe("personas", () => {
  it("manual create", () => {
    const { service, user } = setup();
    const persona = service.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Research Analyst",
      description: "Helps with research",
      systemInstruction: "Be precise",
      defaultTone: "direct"
    });
    expect(persona.slug).toBe("research-analyst");
  });

  it("AI draft create", async () => {
    const { service, user } = setup();
    const draft = await service.createAiDraft({
      scope: "user",
      ownerUserId: user.id,
      goal: "a senior TypeScript architecture agent",
      actorUserId: user.id
    });
    expect(draft.token).toContain("draft_");
    expect(draft.draft.name).toBe("Research Analyst");
  });

  it("draft confirm", async () => {
    const { service, repositories, user } = setup();
    const draft = await service.createAiDraft({
      scope: "user",
      ownerUserId: user.id,
      goal: "a senior TypeScript architecture agent",
      actorUserId: user.id
    });
    const pending = repositories.pendingActions.getByToken(draft.token);
    expect(pending).toBeDefined();
    const persona = service.confirmDraft(pending!.payloadJson);
    repositories.pendingActions.updateStatus(draft.token, "confirmed");
    expect(persona.name).toBe("Research Analyst");
  });

  it("draft cancel", async () => {
    const { service, repositories, user } = setup();
    const draft = await service.createAiDraft({
      scope: "user",
      ownerUserId: user.id,
      goal: "cancel me",
      actorUserId: user.id
    });
    repositories.pendingActions.updateStatus(draft.token, "cancelled");
    expect(repositories.pendingActions.getByToken(draft.token)?.status).toBe("cancelled");
  });

  it("slug generation and duplicate name handling", () => {
    const { service, user } = setup();
    service.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Research Analyst",
      description: "One",
      systemInstruction: "A",
      defaultTone: "direct"
    });
    expect(() =>
      service.createManual({
        scope: "user",
        ownerUserId: user.id,
        name: "Research Analyst",
        description: "Two",
        systemInstruction: "B",
        defaultTone: "direct"
      })
    ).toThrow(/already exists/i);
  });

  it("list pagination and show formatting", () => {
    const { service, user } = setup();
    for (let index = 0; index < 12; index += 1) {
      service.createManual({
        scope: "user",
        ownerUserId: user.id,
        name: `Persona ${index}`,
        description: "Desc",
        systemInstruction: "Instr",
        defaultTone: "direct"
      });
    }
    const page = service.list("user", user.id, undefined, 2, 10);
    expect(page.items).toHaveLength(2);
    expect(formatPersona(page.items[0]!)).toContain("Persona:");
  });

  it("edit validation", () => {
    const { service, user } = setup();
    const persona = service.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Edit Me",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    expect(() => service.edit(persona, "name", "")).toThrow(/cannot be empty/i);
  });

  it("clone archive restore delete", () => {
    const { service, user } = setup();
    const persona = service.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Base",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    const clone = service.clone(persona, "Base Clone");
    expect(clone.slug).toBe("base-clone");
    expect(service.archive(persona).status).toBe("archived");
    expect(service.restore(persona).status).toBe("active");
    expect(service.markDeleted(persona).status).toBe("deleted");
  });

  it("config mutation and invalid capability rejection", () => {
    const { service, user } = setup();
    const persona = service.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Config",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    const updated = service.updateCapability(persona, "chatHistory", false);
    expect(updated.capabilities.chatHistory).toBe(false);
    expect(() => service.updateCapability(persona, "wat", true)).toThrow(/Invalid capability/);
  });

  it("group persona admin gating", async () => {
    const { service, user, group } = setup();
    const command = createPersonaCommands(service)[0]!;
    const denied = await command.execute({
      senderId: user.id,
      chatId: group.id,
      isGroup: true,
      isAdmin: false,
      isOwner: false,
      request: {
        rawText: '!persona create name="A" description="B" instruction="C" tone="D"',
        prefix: "!",
        commandName: "persona",
        alias: "persona",
        args: ["create"],
        rawArgs: 'create name="A" description="B" instruction="C" tone="D"'
      }
    });
    expect(denied.code).toBe("permission_denied");
  });
});
