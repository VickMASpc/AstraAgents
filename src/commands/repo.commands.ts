import type { CodeReviewService } from "../repo-analysis/code-review.service.js";
import { formatRepoReport } from "../repo-analysis/repo-analysis.presenter.js";
import type { RepoAnalysisService } from "../repo-analysis/repo-analysis.service.js";
import type { RegisteredCommand } from "../router/command.types.js";

export function createRepoCommands(
  repoAnalysisService: RepoAnalysisService,
  codeReviewService: CodeReviewService
): RegisteredCommand[] {
  return [
    {
      metadata: {
        name: "repo",
        aliases: [],
        mode: "system",
        description: "Analyze a public GitHub repository.",
        rateLimitKey: "repo-analysis"
      },
      execute: async ({ request, senderId, chatId, isGroup }) => {
        const scope = isGroup ? "group" : "user";
        const [personaSlug, url] = request.args;
        const result = await repoAnalysisService.analyze({
          scope,
          actorUserId: senderId,
          groupId: scope === "group" ? chatId : undefined,
          personaSlug: personaSlug ?? "",
          url: url ?? ""
        });
        return { ok: true, code: "handled", reply: formatRepoReport(result.report) };
      }
    },
    {
      metadata: {
        name: "review",
        aliases: [],
        mode: "system",
        description: "Review pasted code or a public GitHub repository.",
        rateLimitKey: "repo-analysis"
      },
      execute: async ({ request, senderId, chatId, isGroup }) => {
        const scope = isGroup ? "group" : "user";
        const personaSlug = request.args[0] ?? "";
        const input = request.rawArgs.split(/\s+/).slice(1).join(" ");
        const result = await codeReviewService.review({
          scope,
          actorUserId: senderId,
          groupId: scope === "group" ? chatId : undefined,
          personaSlug,
          input
        });
        return { ok: true, code: "handled", reply: result.review };
      }
    }
  ];
}
