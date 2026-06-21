import type { ChatService } from "../chats/chat.service.js";
import type { GoogleAiService } from "../google-ai/google-ai.service.js";
import type { PersonaService } from "../personas/persona.service.js";
import { AppError } from "../utils/errors.js";
import { GitHubFetcher } from "./github-fetcher.js";
import { parsePublicGitHubUrl } from "./github-url.js";
import { RepoAnalysisStore } from "./repo-analysis.repository.js";

export class RepoAnalysisService {
  public constructor(
    private readonly fetcher: GitHubFetcher,
    private readonly store: RepoAnalysisStore,
    private readonly googleAi: GoogleAiService,
    private readonly personaService: PersonaService,
    private readonly chatService: ChatService
  ) {}

  public async analyze(params: {
    scope: "user" | "group";
    actorUserId: string;
    groupId?: string;
    personaSlug: string;
    url: string;
  }) {
    const parsed = parsePublicGitHubUrl(params.url);
    if (!parsed) {
      throw new AppError("Only public GitHub URLs are supported.", "INVALID_GITHUB_URL");
    }
    const persona = this.personaService.get(params.scope, params.personaSlug, params.actorUserId, params.groupId);
    if (!persona || !persona.capabilities.repoAnalysis) {
      throw new AppError("Repo analysis is disabled for this persona.", "REPO_ANALYSIS_DISABLED");
    }
    const chat = this.chatService.current(params.scope, persona.id, params.actorUserId, params.groupId);
    const snapshot = await this.fetcher.fetchRepository(parsed.url);
    const prompt = [
      "Static analysis only. Never execute code or install dependencies.",
      `Repository: ${parsed.url}`,
      ...snapshot.files.map((file) => `FILE ${file.path}\n${file.content}`)
    ].join("\n\n");
    const response = await this.googleAi.generateText({
      feature: "summary",
      prompt,
      systemInstruction: "Perform static repository analysis only."
    });
    const reportId = this.store.saveReport({
      chatId: chat?.id,
      url: parsed.url,
      kind: "repo",
      report: response.text,
      files: snapshot.files
    });
    return { reportId, report: response.text, fileCount: snapshot.files.length };
  }
}
