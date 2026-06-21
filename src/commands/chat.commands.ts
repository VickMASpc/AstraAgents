import { formatChat } from "../chats/chat.presenter.js";
import type { ChatService } from "../chats/chat.service.js";
import type { PersonaService } from "../personas/persona.service.js";
import type { RegisteredCommand } from "../router/command.types.js";

export function createChatCommands(
  chatService: ChatService,
  personaService: PersonaService
): RegisteredCommand[] {
  return [
    {
      metadata: {
        name: "chat",
        aliases: [],
        mode: "system",
        description: "Manage persona chats."
      },
      execute: ({ request, senderId, chatId, isGroup }) => {
        const scope = isGroup ? "group" : "user";
        const action = request.args[0];
        if (action === "new") {
          const persona = personaService.get(scope, request.args[1] ?? "", scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined);
          if (!persona) {
            return { ok: false, code: "invalid_arguments", reply: "Persona not found." };
          }
          const chat = chatService.createNew({
            personaId: persona.id,
            ownerUserId: scope === "user" ? senderId : undefined,
            groupId: scope === "group" ? chatId : undefined,
            scope,
            title: request.args.slice(2).join(" ") || undefined,
            createdByUserId: senderId
          });
          return { ok: true, code: "handled", reply: formatChat(chat) };
        }
        if (action === "continue") {
          const chat = chatService.continueChat(scope, request.args[1] ?? "", scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined);
          return { ok: true, code: "handled", reply: formatChat(chat) };
        }
        if (action === "list") {
          const maybePersona = request.args[1];
          const persona = maybePersona ? personaService.get(scope, maybePersona, scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined) : undefined;
          const page = Number.parseInt(persona ? request.args[2] ?? "1" : request.args[1] ?? "1", 10);
          const result = chatService.list(scope, scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined, page, persona?.id);
          return { ok: true, code: "handled", reply: result.items.map((chat) => `${chat.slug}: ${chat.title}`).join("\n") || "No chats." };
        }
        if (action === "current") {
          const personas = personaService.list(scope, scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined, 1, 100).items;
          for (const persona of personas) {
            const current = chatService.current(scope, persona.id, scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined);
            if (current) {
              return {
                ok: true,
                code: "handled",
                reply: [
                  `Current persona: ${persona.name} (${persona.slug})`,
                  `Current chat: ${current.title} (${current.slug})`,
                  "Next:",
                  `!reply <message>`,
                  `!chat show ${current.slug}`,
                  `!talk ${persona.slug} <message>`
                ].join("\n")
              };
            }
          }
          return { ok: true, code: "handled", reply: "No current chat. Try !chat new <persona> or !talk <persona> <message>." };
        }
        if (action === "show") {
          const chat = chatService.continueChat(scope, request.args[1] ?? "", scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined);
          return { ok: true, code: "handled", reply: formatChat(chat) };
        }
        if (action === "rename") {
          const chat = chatService.continueChat(scope, request.args[1] ?? "", scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined);
          return { ok: true, code: "handled", reply: formatChat(chatService.rename(chat.id, request.args.slice(2).join(" "))) };
        }
        if (action === "archive" || action === "restore" || action === "delete") {
          const chat = chatService.continueChat(scope, request.args[1] ?? "", scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined);
          if (action === "delete") {
            return { ok: true, code: "handled", reply: `Confirmation required. Delete ${chat.slug} with !confirm delete-${chat.slug}` };
          }
          const updated = action === "archive" ? chatService.archive(chat.id) : action === "restore" ? chatService.restore(chat.id) : chatService.delete(chat.id);
          return { ok: true, code: "handled", reply: formatChat(updated) };
        }
        if (action === "clear") {
          const chat = chatService.continueChat(scope, request.args[1] ?? "", scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined);
          return { ok: true, code: "handled", reply: `Confirmation required. Clear ${chat.slug} with !confirm clear-${chat.slug}` };
        }
        return { ok: false, code: "invalid_arguments", reply: "Unsupported chat action." };
      }
    }
  ];
}
