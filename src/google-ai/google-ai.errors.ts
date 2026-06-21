import { safeRedactValue } from "../security/redaction.js";
import { AppError, toError } from "../utils/errors.js";

export class GoogleAiServiceError extends AppError {
  public constructor(
    message: string,
    code = "GOOGLE_AI_ERROR",
    causeData?: unknown
  ) {
    super(message, code, causeData);
    this.name = "GoogleAiServiceError";
  }
}

export function getGoogleAiErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "status" in error) {
    return String(error.status);
  }
  if (error instanceof AppError) {
    return error.code;
  }
  return "UNKNOWN";
}

export function isRetryableGoogleAiError(error: unknown): boolean {
  const code = getGoogleAiErrorCode(error);
  return code === "429" || code === "500" || code === "503";
}

export function sanitizeGoogleAiError(error: unknown): GoogleAiServiceError {
  const base = toError(error);
  const code = getGoogleAiErrorCode(error);
  return new GoogleAiServiceError(safeRedactValue(base.message, "error"), code, {
    name: base.name
  });
}
