import { REDACTION_MASK } from "../config/constants.js";

const SECRET_KEY_PATTERNS = [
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

export function safeRedactValue(value: string, keyHint?: string): string {
  if (value.length === 0) {
    return value;
  }

  if (keyHint && SECRET_KEY_PATTERNS.some((pattern) => pattern.test(keyHint))) {
    return REDACTION_MASK;
  }

  const lowerValue = value.toLowerCase();
  if (
    lowerValue.includes("s.whatsapp.net") ||
    lowerValue.includes("g.us") ||
    lowerValue.includes("wa-auth") ||
    lowerValue.includes("gemini") ||
    /^\.?\/?data\/wa-auth/.test(lowerValue)
  ) {
    return REDACTION_MASK;
  }

  return value.replace(JID_PATTERN, REDACTION_MASK).replace(LONG_DIGIT_PATTERN, REDACTION_MASK);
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
