import type { PersonaRuntimeService } from "../personas/persona-runtime.service.js";
import type { PersonaService } from "../personas/persona.service.js";
import type { RegisteredCommand } from "../router/command.types.js";

export function createTalkCommands(
  runtime: PersonaRuntimeService,
  personaService: PersonaService
): RegisteredCommand[] {
  return [
    {
      metadata: {
        name: "talk",
        aliases: ["p"],
        mode: "system",
        description: "Talk to a persona.",
        rateLimitKey: "persona-response"
      },
      execute: async ({ request, senderId, chatId, isGroup }) => {
        const scope = isGroup ? "group" : "user";
        const personaSlug = request.args[0] ?? "";
        const message = request.args.slice(1).join(" ");
        const result = await runtime.talk({
          scope,
          actorUserId: senderId,
          groupId: scope === "group" ? chatId : undefined,
          personaSlug,
          message
        });
        return { ok: true, code: "handled", reply: result.chunks.join("\n") };
      }
    },
    {
      metadata: {
        name: "reply",
        aliases: [],
        mode: "system",
        description: "Reply on the active persona chat.",
        rateLimitKey: "persona-response"
      },
      execute: async ({ request, senderId, chatId, isGroup }) => {
        const scope = isGroup ? "group" : "user";
        const personas = personaService.list(scope, scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined, 1, 100).items;
        for (const persona of personas) {
          try {
            const result = await runtime.reply({
              scope,
              actorUserId: senderId,
              groupId: scope === "group" ? chatId : undefined,
              personaSlug: persona.slug,
              message: request.rawArgs
            });
            return { ok: true, code: "handled", reply: result.chunks.join("\n") };
          } catch {
            continue;
          }
        }
        return { ok: false, code: "invalid_arguments", reply: "No active chat." };
      }
    }
  ];
}
