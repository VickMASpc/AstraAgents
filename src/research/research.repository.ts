import type { createRepositories } from "../db/repositories/index.js";

type Repositories = ReturnType<typeof createRepositories>;

export class ResearchStore {
  public constructor(private readonly repositories: Repositories["research"]) {}

  public saveReport(params: {
    chatId?: string;
    topic: string;
    kind: "research" | "deepresearch";
    report: string;
    sources: readonly { title: string; url: string; snippet?: string | null }[];
    status?: string;
  }) {
    const reportId = this.repositories.createReport({
      chatId: params.chatId,
      topic: params.topic,
      kind: params.kind,
      report: params.report,
      status: params.status
    });
    for (const source of params.sources) {
      this.repositories.addSource({
        reportId,
        title: source.title,
        url: source.url,
        snippet: source.snippet ?? null
      });
    }
    return reportId;
  }
}
