import type { ChatService } from "../chats/chat.service.js";
import type { GoogleAiService } from "../google-ai/google-ai.service.js";
import type { PersonaService } from "../personas/persona.service.js";
import { AppError } from "../utils/errors.js";
import { GitHubFetcher } from "./github-fetcher.js";
import { parsePublicGitHubUrl } from "./github-url.js";
import { RepoAnalysisStore } from "./repo-analysis.repository.js";

export class CodeReviewService {
  public constructor(
    private readonly fetcher: GitHubFetcher,
    private readonly store: RepoAnalysisStore,
    private readonly googleAi: GoogleAiService,
    private readonly personaService: PersonaService,
    private readonly chatService: ChatService
  ) {}

  public async review(params: {
    scope: "user" | "group";
    actorUserId: string;
    groupId?: string;
    personaSlug: string;
    input: string;
  }) {
    const persona = this.personaService.get(params.scope, params.personaSlug, params.actorUserId, params.groupId);
    if (!persona || !persona.capabilities.codeReview) {
      throw new AppError("Code review is disabled for this persona.", "CODE_REVIEW_DISABLED");
    }
    const chat = this.chatService.current(params.scope, persona.id, params.actorUserId, params.groupId);
    const parsedUrl = parsePublicGitHubUrl(params.input.trim());
    let prompt = "Static analysis only. Never execute code.\n";
    let inputKind: "repo" | "pasted" = "pasted";
    if (parsedUrl) {
      inputKind = "repo";
      const snapshot = await this.fetcher.fetchRepository(parsedUrl.url);
      prompt += snapshot.files.map((file) => `FILE ${file.path}\n${file.content}`).join("\n\n");
      this.store.saveReport({
        chatId: chat?.id,
        url: parsedUrl.url,
        kind: "review",
        report: "",
        files: snapshot.files
      });
    } else {
      prompt += params.input;
    }
    const response = await this.googleAi.generateText({
      feature: "summary",
      prompt,
      systemInstruction: "Perform a static code review. Do not execute anything."
    });
    const reviewId = this.store.saveCodeReview({
      chatId: chat?.id,
      inputKind,
      target: params.input,
      review: response.text
    });
    return { reviewId, review: response.text };
  }
}
