import { mkdirSync } from "node:fs";

import { GoogleGenAI } from "@google/genai";

import { createSafeEnvSummary, loadEnv } from "./config/env.js";
import { loadRuntime } from "./runtime/bootstrap.js";

async function main(): Promise<void> {
  const env = loadEnv();
  mkdirSync("./data", { recursive: true });

  const { logger, statusServer, whatsapp } = await loadRuntime(env, {
    createAiClient: () => new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, apiVersion: env.GEMINI_API_VERSION })
  });

  logger.info("AstraAgents started", { env: createSafeEnvSummary(env) });

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    logger.info("Shutdown requested", { signal });
    await Promise.allSettled([statusServer?.close(), whatsapp?.close()]);
    process.exit(0);
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
