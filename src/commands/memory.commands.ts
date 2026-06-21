import type { MemoryService } from "../memory/memory.service.js";
import type { RegisteredCommand } from "../router/command.types.js";

export function createMemoryCommands(memoryService: MemoryService): RegisteredCommand[] {
  return [
    {
      metadata: {
        name: "memory",
        aliases: [],
        mode: "system",
        description: "Manage explicit memory."
      },
      execute: ({ request, senderId, chatId, isGroup }) => {
        const action = request.args[0];
        const scope = isGroup ? "group" : "user";
        if (action === "add") {
          const fact = request.rawArgs.replace(/^add\s+/i, "");
          const id = memoryService.add({
            scope,
            ownerUserId: scope === "user" ? senderId : undefined,
            groupId: scope === "group" ? chatId : undefined,
            content: fact
          });
          return { ok: true, code: "handled", reply: `Stored memory ${id}` };
        }

        if (action === "list") {
          const page = Number.parseInt(request.args[1] ?? "1", 10);
          const result = memoryService.list({
            scope,
            ownerUserId: scope === "user" ? senderId : undefined,
            groupId: scope === "group" ? chatId : undefined,
            page
          });
          return {
            ok: true,
            code: "handled",
            reply: result.items.map((item) => `${item.id}: ${item.content}`).join("\n") || "No memory."
          };
        }

        return { ok: false, code: "invalid_arguments", reply: "Unsupported memory action." };
      }
    }
  ];
}
