import { describe, expect, it, vi } from "vitest";

import { createContextCommands } from "../src/commands/context.commands.js";
import { initializeDatabaseAt } from "../src/db/migrate.js";
import { createRepositories } from "../src/db/repositories/index.js";
import { ContextExtractionService } from "../src/context/context.extractor.js";
import { ContextService } from "../src/context/context.service.js";
import { loadEnv } from "../src/config/env.js";
import { MemoryService } from "../src/memory/memory.service.js";
import { ProfileService } from "../src/profiles/profile.service.js";

function setup() {
  const client = initializeDatabaseAt(":memory:");
  const repositories = createRepositories(client.db);
  const user = repositories.users.upsert({ jidHash: "jid_user" });
  const group = repositories.groups.upsert({ jidHash: "jid_group" });
  const profiles = new ProfileService(repositories);
  profiles.ensureProfiles(user.id, group.id);
  return {
    client,
    repositories,
    user,
    group,
    profiles,
    memory: new MemoryService(repositories),
    context: new ContextService(repositories)
  };
}

describe("context and privacy", () => {
  it("supports privacy mode transitions", () => {
    const { profiles, user } = setup();
    profiles.setPrivacyMode("user", "minimal", user.id);
    expect(profiles.getPrivacyMode("user", user.id)).toBe("minimal");
    profiles.setPrivacyMode("user", "rich", user.id);
    expect(profiles.getPrivacyMode("user", user.id)).toBe("rich");
  });

  it("supports explicit memory CRUD", () => {
    const { memory, user } = setup();
    const id = memory.add({
      scope: "user",
      ownerUserId: user.id,
      content: "Likes tea"
    });
    expect(memory.list({ scope: "user", ownerUserId: user.id }).items).toHaveLength(1);
    expect(memory.show(id)?.content).toBe("Likes tea");
    expect(memory.delete(id)).toBe(true);
    expect(memory.clear({ scope: "user", ownerUserId: user.id })).toBe(0);
  });

  it("minimal mode excludes inferred context", () => {
    const { profiles, context, user } = setup();
    profiles.addFact({
      ownerScope: "user",
      ownerUserId: user.id,
      fact: "Inferred detail",
      source: "ai",
      explicit: false,
      sensitivity: "low"
    });
    const built = context.build({
      actorUserId: user.id,
      chatScope: "user",
      privacyMode: "minimal",
      personaCapabilities: {
        readMemoryFacts: true,
        readProfileFacts: true
      }
    });
    expect(built.profileFacts).toEqual([]);
  });

  it("normal mode includes allowed low and medium facts", () => {
    const { profiles, context, user } = setup();
    profiles.addFact({
      ownerScope: "user",
      ownerUserId: user.id,
      fact: "Low fact",
      source: "user",
      explicit: true,
      sensitivity: "low"
    });
    profiles.addFact({
      ownerScope: "user",
      ownerUserId: user.id,
      fact: "Medium fact",
      source: "user",
      explicit: true,
      sensitivity: "medium"
    });
    const built = context.build({
      actorUserId: user.id,
      chatScope: "user",
      privacyMode: "normal",
      personaCapabilities: {
        readMemoryFacts: true,
        readProfileFacts: true
      }
    });
    expect(built.profileFacts).toEqual(expect.arrayContaining(["Low fact", "Medium fact"]));
  });

  it("rich mode includes richer allowed facts", () => {
    const { memory, context, user } = setup();
    memory.add({
      scope: "user",
      ownerUserId: user.id,
      content: "Explicit high",
      sensitivity: "high",
      explicit: true
    });
    const built = context.build({
      actorUserId: user.id,
      chatScope: "user",
      privacyMode: "rich",
      personaCapabilities: {
        readMemoryFacts: true,
        readProfileFacts: true
      }
    });
    expect(built.memoryFacts).toContain("Explicit high");
  });

  it("persona capability can disable memory read", () => {
    const { memory, context, user } = setup();
    memory.add({
      scope: "user",
      ownerUserId: user.id,
      content: "Hidden memory"
    });
    const built = context.build({
      actorUserId: user.id,
      chatScope: "user",
      privacyMode: "rich",
      personaCapabilities: {
        readMemoryFacts: false,
        readProfileFacts: true
      }
    });
    expect(built.memoryFacts).toEqual([]);
  });

  it("group memory requires group scope", () => {
    const { memory, context, user, group } = setup();
    memory.add({
      scope: "group",
      groupId: group.id,
      content: "Group note"
    });
    const built = context.build({
      actorUserId: user.id,
      chatScope: "user",
      privacyMode: "rich",
      personaCapabilities: {
        readMemoryFacts: true,
        readProfileFacts: true
      }
    });
    expect(built.memoryFacts).toEqual([]);
  });

  it("reports latest used context", () => {
    const { context, user } = setup();
    context.trackUsed({
      actorUserId: user.id,
      scope: "user",
      context: {
        privacyMode: "normal",
        profileFacts: ["A"],
        memoryFacts: ["B"]
      }
    });
    const used = context.latestUsed(user.id);
    expect(used?.memoryFacts).toEqual(["B"]);
  });

  it("renders !context used output", async () => {
    const { context, profiles, user } = setup();
    context.trackUsed({
      actorUserId: user.id,
      scope: "user",
      context: {
        privacyMode: "normal",
        profileFacts: ["P"],
        memoryFacts: ["M"]
      }
    });
    const command = createContextCommands(context, profiles)[0];
    expect(command).toBeDefined();
    const result = await command!.execute({
      senderId: user.id,
      chatId: "chat",
      isGroup: false,
      isAdmin: false,
      isOwner: false,
      request: {
        rawText: "!context used",
        prefix: "!",
        commandName: "context",
        alias: "context",
        args: ["used"],
        rawArgs: "used"
      }
    });
    expect(result.reply).toContain("\"memoryFacts\":[\"M\"]");
  });

  it("checks profile reset permissions", () => {
    const { profiles, user } = setup();
    expect(profiles.canResetProfile("user", user.id, user.id, false)).toBe(true);
    expect(profiles.canResetProfile("group", user.id, user.id, false)).toBe(false);
  });

  it("rejects disallowed extracted facts", async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      JID_HASH_SALT: "salt",
      ENABLE_AI_MEMORY_EXTRACTION: "true"
    });
    const extractor = new ContextExtractionService(env, {
      generateStructured: vi.fn(async () => ({
        text: "",
        model: "gemini",
        data: {
          facts: [
            {
              content: "Secret detail",
              source: "ai",
              confidence: 90,
              sensitivity: "high",
              explicit: false
            },
            {
              content: "Allowed fact",
              source: "ai",
              confidence: 60,
              sensitivity: "low",
              explicit: true
            }
          ]
        }
      }))
    } as never);

    const facts = await extractor.extractCandidateFacts({
      interactionText: "hello",
      privacyMode: "rich"
    });
    expect(facts).toEqual([
      expect.objectContaining({
        content: "Allowed fact"
      })
    ]);
  });
});
