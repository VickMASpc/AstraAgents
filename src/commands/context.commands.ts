import type { ContextService } from "../context/context.service.js";
import type { ProfileService } from "../profiles/profile.service.js";
import type { RegisteredCommand } from "../router/command.types.js";

export function createContextCommands(
  contextService: ContextService,
  profileService: ProfileService
): RegisteredCommand[] {
  return [
    {
      metadata: {
        name: "context",
        aliases: [],
        mode: "system",
        description: "Inspect or reset context."
      },
      execute: ({ request, senderId, chatId, isGroup, isAdmin }) => {
        const action = request.args[0];
        if (action === "used") {
          const used = contextService.latestUsed(senderId, isGroup ? chatId : undefined);
          return {
            ok: true,
            code: "handled",
            reply: used ? JSON.stringify(used) : "No context used yet."
          };
        }

        if (action === "reset" && request.args[1] === "group") {
          if (!profileService.canResetProfile("group", senderId, senderId, isAdmin)) {
            return { ok: false, code: "permission_denied", reply: "Group reset requires admin." };
          }
          profileService.setPrivacyMode("group", "normal", senderId, chatId);
          return { ok: true, code: "handled", reply: "Group context reset." };
        }

        return {
          ok: true,
          code: "handled",
          reply: action === "group" ? "Group context available." : "User context available."
        };
      }
    }
  ];
}
