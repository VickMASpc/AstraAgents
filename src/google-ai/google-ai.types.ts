import type { z } from "zod";

export type GoogleAiFeature =
  | "persona-answer"
  | "persona-draft"
  | "summary"
  | "thinking"
  | "search"
  | "code"
  | "structured"
  | "memory-extraction";

export type GoogleAiRequestKind = "text" | "thinking" | "structured" | "search" | "code";

export interface GoogleAiBaseRequest {
  readonly feature: GoogleAiFeature;
  readonly prompt: string;
  readonly systemInstruction?: string;
  readonly userHash?: string;
  readonly groupHash?: string;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
}

export interface GenerateTextRequest extends GoogleAiBaseRequest {
  readonly feature: Exclude<GoogleAiFeature, "thinking" | "structured" | "search" | "code">;
}

export interface GenerateThinkingRequest extends GoogleAiBaseRequest {
  readonly feature: "thinking";
}

export interface GenerateSearchRequest extends GoogleAiBaseRequest {
  readonly feature: "search";
}

export interface GenerateCodeRequest extends GoogleAiBaseRequest {
  readonly feature: "code";
}

export interface GenerateStructuredRequest<TSchema extends z.ZodTypeAny> extends GoogleAiBaseRequest {
  readonly feature: "structured" | "memory-extraction" | "persona-draft";
  readonly schema: TSchema;
}

export interface GoogleAiTextResponse {
  readonly text: string;
  readonly model: string;
  readonly finishReason?: string;
}

export interface GoogleAiStructuredResponse<T> extends GoogleAiTextResponse {
  readonly data: T;
}

export interface GoogleAiUsageRecord {
  readonly feature: GoogleAiFeature;
  readonly requestKind: GoogleAiRequestKind;
  readonly model: string;
  readonly toolsRequested: readonly string[];
  readonly toolsUsed: readonly string[];
  readonly finishReason?: string;
  readonly blocked: boolean;
  readonly latencyMs: number;
  readonly promptTokenCount?: number;
  readonly candidateTokenCount?: number;
  readonly thoughtTokenCount?: number;
  readonly toolUsePromptTokenCount?: number;
  readonly totalTokenCount?: number;
  readonly promptChars: number;
  readonly responseChars: number;
  readonly success: boolean;
  readonly userHash?: string;
  readonly groupHash?: string;
  readonly errorCode?: string;
  readonly metadataJson?: string;
}

export interface GoogleAiUsageStore {
  recordUsage(record: GoogleAiUsageRecord): void;
}
