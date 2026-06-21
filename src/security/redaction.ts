import { REDACTION_MASK } from "../config/constants.js";
import { isRawJid } from "./hash.js";

const SECRET_KEY_PATTERNS = [
  /google/i,
  /gemini/i,
  /api[-_]?key/i,
  /token/i,
  /secret/i,
  /password/i,
  /owner/i,
  /pairing/i,
  /auth/i,
  /jid/i
];

const JID_PATTERN = /\b\d{6,20}(:\d+)?@(?:s\.whatsapp\.net|g\.us|lid)\b/gi;
const LONG_DIGIT_PATTERN = /\b\d{8,20}\b/g;
const API_KEY_PATTERN = /\b(?:AIza|sk-|ya29\.)[A-Za-z0-9._-]+\b/g;

export function redactRawJid(value: string): string {
  return isRawJid(value) ? REDACTION_MASK : value.replace(JID_PATTERN, REDACTION_MASK);
}

export function safeRedactValue(value: string, keyHint?: string): string {
  if (value.length === 0) {
    return value;
  }

  if (keyHint && SECRET_KEY_PATTERNS.some((pattern) => pattern.test(keyHint))) {
    return REDACTION_MASK;
  }

  const lowerValue = value.toLowerCase();
  if (
    lowerValue.includes("wa-auth") ||
    lowerValue.includes("google_ai") ||
    lowerValue.includes("gemini") ||
    /^\.?\/?data\/wa-auth/.test(lowerValue)
  ) {
    return REDACTION_MASK;
  }

  return redactRawJid(value).replace(API_KEY_PATTERN, REDACTION_MASK).replace(LONG_DIGIT_PATTERN, REDACTION_MASK);
}

export function redactObjectDeep<T>(input: T): T {
  if (typeof input === "string") {
    return safeRedactValue(input) as T;
  }

  if (Array.isArray(input)) {
    return input.map((item) => redactObjectDeep(item)) as T;
  }

  if (input !== null && typeof input === "object") {
    const entries = Object.entries(input as Record<string, unknown>).map(([key, value]) => [
      key,
      typeof value === "string" ? safeRedactValue(value, key) : redactObjectDeep(value)
    ]);

    return Object.fromEntries(entries) as T;
  }

  return input;
}
