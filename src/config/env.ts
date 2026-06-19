import { config as loadDotEnv } from "dotenv";
import { z } from "zod";

import { APP_NAME } from "./constants.js";
import { safeRedactValue } from "../security/redaction.js";

loadDotEnv();

const booleanSchema = z
  .union([z.boolean(), z.string()])
  .transform((value, ctx) => {
    if (typeof value === "boolean") {
      return value;
    }

    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "y", "on"].includes(normalized)) {
      return true;
    }
    if (["false", "0", "no", "n", "off", ""].includes(normalized)) {
      return false;
    }

    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Invalid boolean value: ${value}`
    });
    return z.NEVER;
  });

const positiveIntSchema = z
  .union([z.number().int().positive(), z.string()])
  .transform((value, ctx) => {
    if (typeof value === "number") {
      return value;
    }

    const parsed = Number.parseInt(value.trim(), 10);
    if (Number.isNaN(parsed) || parsed <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Invalid positive integer value: ${value}`
      });
      return z.NEVER;
    }

    return parsed;
  });

const ownerNumbersSchema = z
  .string()
  .transform((value) =>
    value
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0)
  )
  .refine((values) => values.every((value) => /^\d{8,20}$/.test(value)), {
    message: "OWNER_NUMBERS must be a comma-separated list of digits."
  });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  BOT_NAME: z.string().trim().min(1).default(APP_NAME),
  BOT_PREFIX: z.string().trim().min(1).default("!"),
  OWNER_NUMBERS: ownerNumbersSchema.default(""),
  JID_HASH_SALT: z.string().trim().min(1, "JID_HASH_SALT is required."),
  DATABASE_URL: z.string().trim().min(1).default("file:./data/astraagents.sqlite"),
  DATABASE_DIALECT: z.literal("sqlite").default("sqlite"),
  WHATSAPP_AUTH_DIR: z.string().trim().min(1).default("./data/wa-auth"),
  WHATSAPP_PAIRING_NUMBER: z.string().trim().optional().default(""),
  WHATSAPP_PRINT_QR: booleanSchema.default(false),
  PUBLIC_STATUS_SERVER: booleanSchema.default(true),
  PORT: positiveIntSchema.default(3000),
  GEMINI_API_KEY: z.string().trim().optional().default(""),
  GEMINI_API_VERSION: z.string().trim().min(1).default("v1beta"),
  GEMINI_AI_MODEL: z.string().trim().min(1).default("gemini-3.5-flash"),
  GEMINI_FAST_MODEL: z.string().trim().min(1).default("gemini-3.1-flash-lite"),
  GEMINI_DEEP_MODEL: z.string().trim().min(1).default("gemini-3.5-flash"),
  ENABLE_GOOGLE_SEARCH: booleanSchema.default(true),
  ENABLE_CODE_EXECUTION: booleanSchema.default(false),
  ENABLE_PUBLIC_REPO_ANALYSIS: booleanSchema.default(true),
  ENABLE_STRUCTURED_OUTPUT: booleanSchema.default(true),
  ENABLE_THOUGHT_SUMMARIES: booleanSchema.default(false),
  AI_MAX_CONTEXT_MESSAGES: positiveIntSchema.default(30),
  AI_MAX_GROUP_CONTEXT_MESSAGES: positiveIntSchema.default(20),
  AI_MAX_RESPONSE_CHARS: positiveIntSchema.default(12000),
  AI_REPLY_CHUNK_SIZE: positiveIntSchema.default(3500),
  GENERAL_AI_RATE_LIMIT_PER_USER_PER_HOUR: positiveIntSchema.default(60),
  SEARCH_RATE_LIMIT_PER_USER_PER_HOUR: positiveIntSchema.default(20),
  DEEP_RESEARCH_RATE_LIMIT_PER_USER_PER_DAY: positiveIntSchema.default(5),
  REPO_ANALYSIS_RATE_LIMIT_PER_USER_PER_DAY: positiveIntSchema.default(10),
  PERSONA_CREATE_RATE_LIMIT_PER_USER_PER_HOUR: positiveIntSchema.default(20),
  MENU_RATE_LIMIT_PER_USER_PER_MINUTE: positiveIntSchema.default(30),
  MAX_USER_MEMORY_ITEMS: positiveIntSchema.default(1000),
  MAX_GROUP_MEMORY_ITEMS: positiveIntSchema.default(2000),
  MAX_USER_PROFILE_FACTS: positiveIntSchema.default(500),
  MAX_GROUP_PROFILE_FACTS: positiveIntSchema.default(800),
  MEMORY_REVIEW_INTERVAL_DAYS: positiveIntSchema.default(30),
  RESPOND_TO_ACTIVE_CHAT_WITHOUT_PREFIX: booleanSchema.default(false),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info")
});

export type Env = z.infer<typeof envSchema>;

export type SafeEnvSummary = Record<string, string | number | boolean | string[]>;

export function parseBooleanEnv(value: string | boolean): boolean {
  return booleanSchema.parse(value);
}

export function parsePositiveIntEnv(value: string | number): number {
  return positiveIntSchema.parse(value);
}

export function parseOwnerNumbers(value: string): string[] {
  return ownerNumbersSchema.parse(value);
}

export function loadEnv(input: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.superRefine((value, ctx) => {
    if (value.NODE_ENV !== "test" && value.GEMINI_API_KEY.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["GEMINI_API_KEY"],
        message: "GEMINI_API_KEY is required outside test environments."
      });
    }
  }).safeParse(input);

  if (!parsed.success) {
    throw new Error(`Environment validation failed: ${parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")}`);
  }

  return parsed.data;
}

export function createSafeEnvSummary(env: Env): SafeEnvSummary {
  const summaryEntries = Object.entries(env).map(([key, value]) => {
    if (Array.isArray(value)) {
      return [key, value.map((entry) => safeRedactValue(entry))];
    }
    if (typeof value === "string") {
      return [key, safeRedactValue(value, key)];
    }
    return [key, value];
  });

  return Object.fromEntries(summaryEntries);
}
