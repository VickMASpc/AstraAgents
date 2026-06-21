import { describe, expect, it } from "vitest";

import { initializeDatabaseAt } from "../src/db/migrate.js";
import { createRepositories } from "../src/db/repositories/index.js";
import { ChatRepository } from "../src/chats/chat.repository.js";
import { ChatService } from "../src/chats/chat.service.js";
import { PersonaRepository } from "../src/personas/persona.repository.js";
import { PersonaService } from "../src/personas/persona.service.js";

function setup() {
  const client = initializeDatabaseAt(":memory:");
  const repositories = createRepositories(client.db);
  const user = repositories.users.upsert({ jidHash: "jid_user" });
  const group = repositories.groups.upsert({ jidHash: "jid_group" });
  const personas = new PersonaService(
    new PersonaRepository(client.db),
    repositories.pendingActions,
    { generateStructured: async () => { throw new Error("unused"); } } as never
  );
  const persona = personas.createManual({
    scope: "user",
    ownerUserId: user.id,
    name: "Guide",
    description: "Desc",
    systemInstruction: "Instr",
    defaultTone: "direct"
  });
  const groupPersona = personas.createManual({
    scope: "group",
    groupId: group.id,
    name: "Group Guide",
    description: "Desc",
    systemInstruction: "Instr",
    defaultTone: "direct"
  });
  return {
    client,
    repositories,
    user,
    group,
    persona,
    groupPersona,
    chatService: new ChatService(new ChatRepository(client.db))
  };
}

describe("persona chats", () => {
  it("new chat and multiple chats for same persona", () => {
    const { chatService, persona, user } = setup();
    const one = chatService.createNew({ personaId: persona.id, ownerUserId: user.id, scope: "user", title: "One" });
    const two = chatService.createNew({ personaId: persona.id, ownerUserId: user.id, scope: "user", title: "Two" });
    expect(one.id).not.toBe(two.id);
    expect(chatService.list("user", user.id).items).toHaveLength(2);
  });

  it("continue chat and active chat pointer", () => {
    const { chatService, persona, user } = setup();
    chatService.createNew({ personaId: persona.id, ownerUserId: user.id, scope: "user", title: "One" });
    const continued = chatService.continueChat("user", "one", user.id);
    expect(chatService.current("user", persona.id, user.id)?.id).toBe(continued.id);
  });

  it("private vs group active chat isolation", () => {
    const { chatService, persona, groupPersona, user, group } = setup();
    const privateChat = chatService.createNew({ personaId: persona.id, ownerUserId: user.id, scope: "user", title: "Private" });
    const groupChat = chatService.createNew({ personaId: groupPersona.id, groupId: group.id, scope: "group", title: "Group" });
    expect(chatService.current("user", persona.id, user.id)?.id).toBe(privateChat.id);
    expect(chatService.current("group", groupPersona.id, undefined, group.id)?.id).toBe(groupChat.id);
  });

  it("list pagination", () => {
    const { chatService, persona, user } = setup();
    for (let index = 0; index < 12; index += 1) {
      chatService.createNew({ personaId: persona.id, ownerUserId: user.id, scope: "user", title: `Chat ${index}` });
    }
    expect(chatService.list("user", user.id, undefined, 2).items).toHaveLength(2);
  });

  it("archive restore delete and deleted chat cannot continue", () => {
    const { chatService, persona, user } = setup();
    const chat = chatService.createNew({ personaId: persona.id, ownerUserId: user.id, scope: "user", title: "Chat" });
    expect(chatService.archive(chat.id).status).toBe("archived");
    expect(chatService.restore(chat.id).status).toBe("active");
    expect(chatService.delete(chat.id).status).toBe("deleted");
    expect(() => chatService.continueChat("user", "chat", user.id)).toThrow();
  });

  it("clear confirmation equivalent and renamed chat", () => {
    const { chatService, persona, user } = setup();
    const chat = chatService.createNew({ personaId: persona.id, ownerUserId: user.id, scope: "user", title: "Chat" });
    chatService.addUserMessage(chat.id, "hello");
    chatService.addModelMessage(chat.id, "world");
    expect(chatService.rename(chat.id, "Renamed").slug).toBe("renamed");
    expect(chatService.clear(chat.id)).toBe(2);
  });

  it("archived chat cannot be active", () => {
    const { chatService, persona, user } = setup();
    const chat = chatService.createNew({ personaId: persona.id, ownerUserId: user.id, scope: "user", title: "Chat" });
    chatService.archive(chat.id);
    expect(() => chatService.continueChat("user", "chat", user.id)).toThrow(/Archived chat/);
  });
});
