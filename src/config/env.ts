import { config as loadDotEnv } from "dotenv";
import { z } from "zod";

import { safeRedactValue } from "../security/redaction.js";
import { APP_NAME, DEFAULT_COMMAND_PREFIX } from "./constants.js";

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
  BOT_PREFIX: z.string().trim().min(1).default(DEFAULT_COMMAND_PREFIX),
  OWNER_NUMBERS: ownerNumbersSchema.default(""),
  JID_HASH_SALT: z.string().trim().min(1, "JID_HASH_SALT is required."),
  DATABASE_URL: z.string().trim().min(1).default("file:./data/astraagents.sqlite"),
  DATABASE_DIALECT: z.literal("sqlite").default("sqlite"),
  WHATSAPP_AUTH_DIR: z.string().trim().min(1).default("./data/wa-auth"),
  WHATSAPP_PAIRING_NUMBER: z.string().trim().optional().default(""),
  WHATSAPP_PRINT_QR: booleanSchema.default(true),
  PUBLIC_STATUS_SERVER: booleanSchema.default(true),
  PORT: positiveIntSchema.default(3000),
  GOOGLE_AI_API_KEY: z.string().trim().optional().default(""),
  GOOGLE_AI_API_VERSION: z.string().trim().min(1).default("v1beta"),
  GOOGLE_AI_MAIN_MODEL: z.string().trim().min(1).default("gemma-4-31b-it"),
  GOOGLE_AI_FAST_MODEL: z.string().trim().min(1).default("gemma-4-26b-a4b-it"),
  GOOGLE_AI_THINKING_MODEL: z.string().trim().min(1).default("gemma-4-31b-it"),
  GOOGLE_AI_PERSONA_DRAFT_MODEL: z.string().trim().min(1).default("gemma-4-26b-a4b-it"),
  GOOGLE_AI_SUMMARY_MODEL: z.string().trim().min(1).default("gemma-4-26b-a4b-it"),
  GOOGLE_AI_SEARCH_MODEL: z.string().trim().min(1).default("gemini-3.5-flash"),
  GOOGLE_AI_CODE_MODEL: z.string().trim().min(1).default("gemini-3.5-flash"),
  GOOGLE_AI_STRUCTURED_MODEL: z.string().trim().min(1).default("gemini-3.5-flash"),
  ENABLE_GOOGLE_SEARCH: booleanSchema.default(true),
  ENABLE_CODE_EXECUTION: booleanSchema.default(false),
  ENABLE_PUBLIC_REPO_ANALYSIS: booleanSchema.default(true),
  ENABLE_STRUCTURED_OUTPUT: booleanSchema.default(true),
  ENABLE_AI_MEMORY_EXTRACTION: booleanSchema.default(true),
  ENABLE_GROUP_PERSONAS: booleanSchema.default(true),
  AI_MAX_CONTEXT_MESSAGES: positiveIntSchema.default(30),
  AI_MAX_GROUP_CONTEXT_MESSAGES: positiveIntSchema.default(20),
  AI_MAX_RESPONSE_CHARS: positiveIntSchema.default(12000),
  AI_REPLY_CHUNK_SIZE: positiveIntSchema.default(3500),
  PERSONA_RESPONSE_RATE_LIMIT_PER_USER_PER_HOUR: positiveIntSchema.default(80),
  PERSONA_CREATION_RATE_LIMIT_PER_USER_PER_DAY: positiveIntSchema.default(50),
  AI_PERSONA_DRAFT_RATE_LIMIT_PER_USER_PER_DAY: positiveIntSchema.default(25),
  RESEARCH_RATE_LIMIT_PER_USER_PER_HOUR: positiveIntSchema.default(10),
  DEEP_RESEARCH_RATE_LIMIT_PER_USER_PER_DAY: positiveIntSchema.default(10),
  REPO_ANALYSIS_RATE_LIMIT_PER_USER_PER_DAY: positiveIntSchema.default(10),
  MEMORY_WRITE_RATE_LIMIT_PER_USER_PER_HOUR: positiveIntSchema.default(40),
  MAX_USER_MEMORY_ITEMS: positiveIntSchema.default(5000),
  MAX_GROUP_MEMORY_ITEMS: positiveIntSchema.default(10000),
  MAX_PROFILE_FACTS_PER_OWNER: positiveIntSchema.default(2000),
  MEMORY_REVIEW_INTERVAL_DAYS: positiveIntSchema.default(30),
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

export { booleanSchema, envSchema, positiveIntSchema };

export function loadEnv(input: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema
    .superRefine((value, ctx) => {
      if (value.NODE_ENV !== "test" && value.GOOGLE_AI_API_KEY.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["GOOGLE_AI_API_KEY"],
          message: "GOOGLE_AI_API_KEY is required outside test environments."
        });
      }
    })
    .safeParse(input);

  if (!parsed.success) {
    throw new Error(
      `Environment validation failed: ${parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`
    );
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
