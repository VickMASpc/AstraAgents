import type { Env } from "../config/env.js";
import type { GoogleAiFeature } from "./google-ai.types.js";

function isGeminiModel(model: string): boolean {
  return model.trim().toLowerCase().startsWith("gemini");
}

function isGemmaModel(model: string): boolean {
  return model.trim().toLowerCase().startsWith("gemma");
}

export function supportsGoogleSearch(model: string): boolean {
  return isGeminiModel(model) && !isGemmaModel(model);
}

export function supportsCodeExecution(model: string): boolean {
  return isGeminiModel(model) && !isGemmaModel(model);
}

export function supportsStructuredOutput(model: string): boolean {
  return isGeminiModel(model) && !isGemmaModel(model);
}

export function selectModelForFeature(env: Env, feature: GoogleAiFeature): string {
  switch (feature) {
    case "persona-answer":
      return env.GOOGLE_AI_MAIN_MODEL;
    case "persona-draft":
      return env.GOOGLE_AI_PERSONA_DRAFT_MODEL;
    case "summary":
      return env.GOOGLE_AI_SUMMARY_MODEL;
    case "thinking":
      return env.GOOGLE_AI_THINKING_MODEL;
    case "search":
      return supportsGoogleSearch(env.GOOGLE_AI_MAIN_MODEL)
        ? env.GOOGLE_AI_MAIN_MODEL
        : env.GOOGLE_AI_SEARCH_MODEL;
    case "code":
      return supportsCodeExecution(env.GOOGLE_AI_MAIN_MODEL)
        ? env.GOOGLE_AI_MAIN_MODEL
        : env.GOOGLE_AI_CODE_MODEL;
    case "structured":
    case "memory-extraction":
      return supportsStructuredOutput(env.GOOGLE_AI_MAIN_MODEL)
        ? env.GOOGLE_AI_MAIN_MODEL
        : env.GOOGLE_AI_STRUCTURED_MODEL;
    default:
      return env.GOOGLE_AI_MAIN_MODEL;
  }
}
