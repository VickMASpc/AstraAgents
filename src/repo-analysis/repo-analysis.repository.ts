import type { createRepositories } from "../db/repositories/index.js";

type Repositories = ReturnType<typeof createRepositories>;

export class RepoAnalysisStore {
  public constructor(private readonly repositories: Repositories["repoAnalysis"]) {}

  public saveReport(params: { chatId?: string; url: string; kind: "repo" | "review"; report: string; files?: readonly { path: string; content: string }[] }) {
    const reportId = this.repositories.createRepoReport({
      chatId: params.chatId,
      url: params.url,
      kind: params.kind,
      report: params.report
    });
    for (const file of params.files ?? []) {
      this.repositories.addRepoFile({
        reportId,
        path: file.path,
        content: file.content
      });
    }
    return reportId;
  }

  public saveCodeReview(params: { chatId?: string; inputKind: "repo" | "pasted"; target: string; review: string }) {
    return this.repositories.createCodeReview({
      chatId: params.chatId,
      inputKind: params.inputKind,
      target: params.target,
      review: params.review
    });
  }
}
