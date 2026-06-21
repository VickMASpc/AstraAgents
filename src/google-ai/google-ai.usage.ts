import type { GoogleAiCallsRepository } from "../db/repositories/index.js";
import type { GoogleAiUsageRecord, GoogleAiUsageStore } from "./google-ai.types.js";

export class RepositoryGoogleAiUsageStore implements GoogleAiUsageStore {
  public constructor(private readonly repository: GoogleAiCallsRepository) {}

  public recordUsage(record: GoogleAiUsageRecord): void {
    this.repository.create({
      feature: record.feature,
      requestKind: record.requestKind,
      model: record.model,
      toolsRequested: record.toolsRequested,
      toolsUsed: record.toolsUsed,
      finishReason: record.finishReason,
      blocked: record.blocked,
      latencyMs: record.latencyMs,
      promptTokenCount: record.promptTokenCount,
      candidateTokenCount: record.candidateTokenCount,
      thoughtTokenCount: record.thoughtTokenCount,
      toolUsePromptTokenCount: record.toolUsePromptTokenCount,
      totalTokenCount: record.totalTokenCount,
      promptChars: record.promptChars,
      responseChars: record.responseChars,
      success: record.success,
      userHash: record.userHash,
      groupHash: record.groupHash,
      errorCode: record.errorCode,
      metadataJson: record.metadataJson
    });
  }
}
