import {
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentResponse,
  type Tool
} from "@google/genai";
import { zodToJsonSchema } from "zod-to-json-schema";
import type { z } from "zod";

import type { Env } from "../config/env.js";
import type { AppLogger } from "../observability/logger.js";
import { safeRedactValue } from "../security/redaction.js";
import {
  isRetryableGoogleAiError,
  sanitizeGoogleAiError
} from "./google-ai.errors.js";
import {
  selectModelForFeature,
  supportsCodeExecution,
  supportsGoogleSearch,
  supportsStructuredOutput
} from "./google-ai.capabilities.js";
import type {
  GenerateCodeRequest,
  GenerateSearchRequest,
  GenerateStructuredRequest,
  GenerateTextRequest,
  GenerateThinkingRequest,
  GoogleAiBaseRequest,
  GoogleAiRequestKind,
  GoogleAiStructuredResponse,
  GoogleAiTextResponse,
  GoogleAiUsageStore
} from "./google-ai.types.js";

interface GoogleAiClientLike {
  readonly models: {
    generateContent(request: unknown): Promise<GenerateContentResponse>;
  };
}

export interface GoogleAiServiceOptions {
  readonly env: Env;
  readonly logger: AppLogger;
  readonly client?: GoogleAiClientLike;
  readonly usageStore?: GoogleAiUsageStore;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getFinishReason(response: GenerateContentResponse): string | undefined {
  return response.candidates?.[0]?.finishReason?.toString();
}

function inferToolsUsed(response: GenerateContentResponse, requested: readonly string[]): string[] {
  const used = new Set<string>();
  if (response.codeExecutionResult) {
    used.add("codeExecution");
  }
  if (response.candidates?.some((candidate) => candidate.groundingMetadata)) {
    used.add("googleSearch");
  }
  for (const tool of requested) {
    if (used.size === 0) {
      used.add(tool);
    }
  }
  return [...used];
}

function getUsageMetadata(response: GenerateContentResponse) {
  return response.usageMetadata;
}

function getResponseText(response: GenerateContentResponse): string {
  return response.text ?? "";
}

function createTools(requestKind: GoogleAiRequestKind, model: string): Tool[] {
  if (requestKind === "search" && supportsGoogleSearch(model)) {
    return [{ googleSearch: {} }];
  }

  if (requestKind === "code" && supportsCodeExecution(model)) {
    return [{ codeExecution: {} }];
  }

  return [];
}

export class GoogleAiService {
  private readonly client: GoogleAiClientLike;

  public constructor(
    private readonly options: GoogleAiServiceOptions
  ) {
    this.client =
      options.client ??
      ((new GoogleGenAI({
        apiKey: options.env.GOOGLE_AI_API_KEY,
        apiVersion: options.env.GOOGLE_AI_API_VERSION
      }) as unknown) as GoogleAiClientLike);
  }

  public async generateText(request: GenerateTextRequest): Promise<GoogleAiTextResponse> {
    return await this.executeText(request, "text");
  }

  public async generateThinking(request: GenerateThinkingRequest): Promise<GoogleAiTextResponse> {
    return await this.executeText(request, "thinking");
  }

  public async generateWithGoogleSearch(request: GenerateSearchRequest): Promise<GoogleAiTextResponse> {
    return await this.executeText(request, "search");
  }

  public async generateWithCodeExecution(request: GenerateCodeRequest): Promise<GoogleAiTextResponse> {
    return await this.executeText(request, "code");
  }

  public async generateStructured<TSchema extends z.ZodTypeAny>(
    request: GenerateStructuredRequest<TSchema>
  ): Promise<GoogleAiStructuredResponse<z.infer<TSchema>>> {
    const response = await this.executeRaw(request, request.feature === "memory-extraction" ? "structured" : "structured");
    const text = getResponseText(response);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(text);
    } catch (error) {
      throw sanitizeGoogleAiError(error);
    }

    const parsed = request.schema.safeParse(parsedJson);
    if (!parsed.success) {
      throw sanitizeGoogleAiError(new Error(parsed.error.message));
    }

    return {
      data: parsed.data,
      text,
      model: selectModelForFeature(this.options.env, request.feature),
      finishReason: getFinishReason(response)
    };
  }

  private async executeText(
    request: GoogleAiBaseRequest,
    requestKind: GoogleAiRequestKind
  ): Promise<GoogleAiTextResponse> {
    const response = await this.executeRaw(request, requestKind);
    return {
      text: getResponseText(response),
      model: selectModelForFeature(this.options.env, request.feature),
      finishReason: getFinishReason(response)
    };
  }

  private async executeRaw(
    request: GoogleAiBaseRequest | GenerateStructuredRequest<z.ZodTypeAny>,
    requestKind: GoogleAiRequestKind
  ): Promise<GenerateContentResponse> {
    const model = selectModelForFeature(this.options.env, request.feature);
    const tools = createTools(requestKind, model);
    const maxRetries = request.maxRetries ?? 2;
    const start = Date.now();
    let attempt = 0;

    while (true) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), request.timeoutMs ?? 20_000);
      try {
        const config: Record<string, unknown> = {
          systemInstruction: request.systemInstruction,
          tools
        };

        if (requestKind === "thinking") {
          config["thinkingConfig"] = {
            thinkingLevel: ThinkingLevel.HIGH
          };
        }

        if ("schema" in request) {
          if (!supportsStructuredOutput(model)) {
            throw sanitizeGoogleAiError(new Error(`Model ${model} does not support structured output.`));
          }
          config["responseMimeType"] = "application/json";
          config["responseJsonSchema"] = zodToJsonSchema(request.schema, "response");
        }

        const response = await this.client.models.generateContent({
          model,
          contents: request.prompt,
          config,
          abortSignal: controller.signal
        });
        clearTimeout(timeout);
        this.persistUsage({
          feature: request.feature,
          requestKind,
          model,
          toolsRequested: tools.map((tool) =>
            "googleSearch" in tool && tool.googleSearch ? "googleSearch" : "codeExecution"
          ),
          toolsUsed: inferToolsUsed(response, tools.map((tool) =>
            "googleSearch" in tool && tool.googleSearch ? "googleSearch" : "codeExecution"
          )),
          finishReason: getFinishReason(response),
          blocked: Boolean(response.promptFeedback?.blockReason),
          latencyMs: Date.now() - start,
          promptTokenCount: getUsageMetadata(response)?.promptTokenCount,
          candidateTokenCount: getUsageMetadata(response)?.candidatesTokenCount,
          thoughtTokenCount: getUsageMetadata(response)?.thoughtsTokenCount,
          toolUsePromptTokenCount: getUsageMetadata(response)?.toolUsePromptTokenCount,
          totalTokenCount: getUsageMetadata(response)?.totalTokenCount,
          promptChars: request.prompt.length,
          responseChars: getResponseText(response).length,
          success: true,
          userHash: request.userHash,
          groupHash: request.groupHash,
          metadataJson: JSON.stringify({
            modelVersion: response.modelVersion ?? null
          })
        });
        return response;
      } catch (error) {
        clearTimeout(timeout);
        const sanitized = sanitizeGoogleAiError(error);
        this.options.logger.error("Google AI request failed", {
          code: sanitized.code,
          message: safeRedactValue(sanitized.message, "error"),
          feature: request.feature,
          model
        });
        if (isRetryableGoogleAiError(error) && attempt < maxRetries) {
          attempt += 1;
          await sleep(150 * attempt);
          continue;
        }
        this.persistUsage({
          feature: request.feature,
          requestKind,
          model,
          toolsRequested: tools.map((tool) =>
            "googleSearch" in tool && tool.googleSearch ? "googleSearch" : "codeExecution"
          ),
          toolsUsed: [],
          finishReason: undefined,
          blocked: false,
          latencyMs: Date.now() - start,
          promptChars: request.prompt.length,
          responseChars: 0,
          success: false,
          userHash: request.userHash,
          groupHash: request.groupHash,
          errorCode: sanitized.code,
          metadataJson: JSON.stringify({ message: sanitized.message })
        });
        throw sanitized;
      }
    }
  }

  private persistUsage(record: ConstructorParameters<typeof Object>[0] & Record<string, unknown>): void {
    this.options.usageStore?.recordUsage(record as never);
  }
}
