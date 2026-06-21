import { describe, expect, it } from "vitest";

import { createChatCommands } from "../src/commands/chat.commands.js";
import { createContextCommands } from "../src/commands/context.commands.js";
import { createMemoryCommands } from "../src/commands/memory.commands.js";
import { createPersonaCommands } from "../src/commands/persona.commands.js";
import { createProfileCommands } from "../src/commands/profile.commands.js";
import { createResearchCommands } from "../src/commands/research.commands.js";
import { createSystemCommands } from "../src/commands/system.commands.js";
import { ChatRepository } from "../src/chats/chat.repository.js";
import { ChatService } from "../src/chats/chat.service.js";
import { initializeDatabaseAt } from "../src/db/migrate.js";
import { createRepositories } from "../src/db/repositories/index.js";
import { MenuService } from "../src/menus/menu.service.js";
import { PersonaRepository } from "../src/personas/persona.repository.js";
import { PersonaService } from "../src/personas/persona.service.js";
import { ProfileService } from "../src/profiles/profile.service.js";
import { MemoryService } from "../src/memory/memory.service.js";
import { ContextService } from "../src/context/context.service.js";
import { CommandRegistry } from "../src/router/command.registry.js";
import { CommandRouter } from "../src/router/command.router.js";

function setupRegistry() {
  const client = initializeDatabaseAt(":memory:");
  const repositories = createRepositories(client.db);
  const user = repositories.users.upsert({ jidHash: "jid_user" });
  const personaService = new PersonaService(
    new PersonaRepository(client.db),
    repositories.pendingActions,
    { generateStructured: async () => ({ data: { name: "x", description: "x", systemInstruction: "x", defaultTone: "x", capabilities: { chatHistory: true, profileRead: true, userMemoryRead: true, groupMemoryRead: true, userMemoryWrite: true, groupMemoryWrite: true, search: true, repoAnalysis: true, codeReview: true, thinking: "standard" }, memoryPermissions: { userScope: "normal", groupScope: "normal" }, examplePrompts: [] }, text: "", model: "gemini" }) } as never
  );
  const chatService = new ChatService(new ChatRepository(client.db));
  const profileService = new ProfileService(repositories);
  const memoryService = new MemoryService(repositories);
  const contextService = new ContextService(repositories);
  const registry = new CommandRegistry();
  [
    ...createSystemCommands({ registry }),
    ...createPersonaCommands(personaService),
    ...createChatCommands(chatService, personaService),
    ...createProfileCommands(profileService),
    ...createMemoryCommands(memoryService),
    ...createContextCommands(contextService, profileService),
    ...createResearchCommands({ ensureResearchContext: () => ({ chat: { id: "chat" } }), latestSources: () => [], research: async () => ({ report: "r", sources: [], reportId: "id" }) } as never, { run: async () => ({ report: "r" }) } as never, chatService)
  ].forEach((command) => registry.register(command));
  return { registry, user, personaService, chatService };
}

describe("ux polish", () => {
  it("every help section exists and every registered command appears in a menu/help path", () => {
    const { registry } = setupRegistry();
    const menu = new MenuService(registry).getPage(1, 100);
    const names = registry.list().map((command) => command.metadata.name);
    for (const name of names) {
      expect(menu.items.some((item) => item.name === name)).toBe(true);
    }
  });

  it("pagination works for menus", () => {
    const { registry } = setupRegistry();
    const page = new MenuService(registry).getPage(2, 3);
    expect(page.page).toBe(2);
  });

  it("destructive command confirmation wording", async () => {
    const { registry, user, personaService } = setupRegistry();
    personaService.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Demo",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    const command = registry.resolve("persona")!;
    const result = await command.execute({
      senderId: user.id,
      chatId: "chat",
      isGroup: false,
      isAdmin: false,
      isOwner: false,
      request: { rawText: "!persona delete demo", prefix: "!", commandName: "persona", alias: "persona", args: ["delete", "demo"], rawArgs: "delete demo" }
    });
    expect(result.reply).toContain("Confirmation required");
  });

  it("current chat display and unknown command hint", async () => {
    const { registry, user, personaService, chatService } = setupRegistry();
    const persona = personaService.createManual({
      scope: "user",
      ownerUserId: user.id,
      name: "Demo",
      description: "Desc",
      systemInstruction: "Instr",
      defaultTone: "direct"
    });
    chatService.createNew({ personaId: persona.id, ownerUserId: user.id, scope: "user", title: "Demo Chat" });
    const chatCommand = registry.resolve("chat")!;
    const current = await chatCommand.execute({
      senderId: user.id,
      chatId: "chat",
      isGroup: false,
      isAdmin: false,
      isOwner: false,
      request: { rawText: "!chat current", prefix: "!", commandName: "chat", alias: "chat", args: ["current"], rawArgs: "current" }
    });
    expect(current.reply).toContain("Current persona");

    const router = new CommandRouter({ registry });
    const unknown = await router.route("!zebra", "!", { senderId: user.id, chatId: "chat", isGroup: false, isAdmin: false, isOwner: false });
    expect(unknown.reply).toContain("Try");
  });
});
