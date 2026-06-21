import type { RegisteredCommand } from "../router/command.types.js";
import type { ProfileService } from "../profiles/profile.service.js";

export function createProfileCommands(profileService: ProfileService): RegisteredCommand[] {
  return [
    {
      metadata: {
        name: "privacy",
        aliases: [],
        mode: "system",
        description: "View or update privacy mode."
      },
      execute: ({ request, senderId, isGroup, chatId }) => {
        const nextMode = request.args[0] as "minimal" | "normal" | "rich" | undefined;
        if (!nextMode) {
          return {
            ok: true,
            code: "handled",
            reply: profileService.getPrivacyMode(isGroup ? "group" : "user", senderId, isGroup ? chatId : undefined)
          };
        }

        profileService.setPrivacyMode(isGroup ? "group" : "user", nextMode, senderId, isGroup ? chatId : undefined);
        return {
          ok: true,
          code: "handled",
          reply: `Privacy mode set to ${nextMode}`
        };
      }
    }
  ];
}
