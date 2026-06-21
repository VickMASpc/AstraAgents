import type { ChatService } from "../chats/chat.service.js";
import type { DeepResearchService } from "../research/deep-research.service.js";
import { formatResearchReport, formatSources } from "../research/research.presenter.js";
import type { ResearchService } from "../research/research.service.js";
import type { RegisteredCommand } from "../router/command.types.js";

export function createResearchCommands(
  researchService: ResearchService,
  deepResearchService: DeepResearchService,
  chatService: ChatService
): RegisteredCommand[] {
  return [
    {
      metadata: {
        name: "research",
        aliases: [],
        mode: "system",
        description: "Run research or show the latest research.",
        rateLimitKey: "research"
      },
      execute: async ({ request, senderId, chatId, isGroup }) => {
        const scope = isGroup ? "group" : "user";
        const topic = request.rawArgs.trim();
        if (topic.length === 0) {
          return { ok: true, code: "handled", reply: "Use !research <topic>" };
        }
        const result = await researchService.research({
          scope,
          actorUserId: senderId,
          groupId: scope === "group" ? chatId : undefined,
          topic
        });
        return { ok: true, code: "handled", reply: formatResearchReport(result.report, result.sources) };
      }
    },
    {
      metadata: {
        name: "deepresearch",
        aliases: [],
        mode: "system",
        description: "Run a four-stage deep research flow.",
        rateLimitKey: "deep-research"
      },
      execute: async ({ request, senderId, chatId, isGroup }) => {
        const scope = isGroup ? "group" : "user";
        const result = await deepResearchService.run({
          scope,
          actorUserId: senderId,
          groupId: scope === "group" ? chatId : undefined,
          topic: request.rawArgs.trim()
        });
        return { ok: true, code: "handled", reply: result.report };
      }
    },
    {
      metadata: {
        name: "sources",
        aliases: [],
        mode: "system",
        description: "Show sources for the latest active chat research."
      },
      execute: ({ senderId, chatId, isGroup }) => {
        const scope = isGroup ? "group" : "user";
        const { chat } = researchService.ensureResearchContext({
          scope,
          actorUserId: senderId,
          groupId: scope === "group" ? chatId : undefined
        });
        const sources = researchService.latestSources(chat.id);
        return { ok: true, code: "handled", reply: formatSources(sources) };
      }
    }
  ];
}
