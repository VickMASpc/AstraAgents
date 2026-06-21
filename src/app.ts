import { mkdirSync } from "node:fs";

import { GoogleGenAI } from "@google/genai";

import { createSafeEnvSummary, loadEnv, type Env } from "./config/env.js";
import { loadRuntime, type RuntimeDependencies, type RuntimeServices } from "./runtime/bootstrap.js";

export interface AppLifecycle extends RuntimeServices {
  readonly bootedAt: Date;
  readonly close: () => Promise<void>;
}

export async function boot(
  input: NodeJS.ProcessEnv = process.env,
  dependencies?: Partial<RuntimeDependencies>
): Promise<AppLifecycle> {
  const env = loadEnv(input);
  mkdirSync("./data", { recursive: true });

  const runtime = await loadRuntime(env, {
    createAiClient:
      dependencies?.createAiClient ??
      (() =>
        new GoogleGenAI({
          apiKey: env.GOOGLE_AI_API_KEY,
          apiVersion: env.GOOGLE_AI_API_VERSION
        }))
  });

  const bootedAt = new Date();
  runtime.logger.info("AstraAgents started", { env: createSafeEnvSummary(env) });

  return {
    ...runtime,
    bootedAt,
    close: async () => {
      await Promise.allSettled([
        runtime.statusServer?.close(),
        runtime.whatsapp?.close(),
        Promise.resolve(runtime.database?.close())
      ]);
    }
  };
}

export async function close(app: Pick<AppLifecycle, "close"> | null | undefined): Promise<void> {
  await app?.close();
}

async function runCli(): Promise<void> {
  const app = await boot();

  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    app.logger.info("Shutdown requested", { signal });
    await app.close();
    process.exit(0);
  };

  process.once("SIGINT", () => void shutdown("SIGINT"));
  process.once("SIGTERM", () => void shutdown("SIGTERM"));
}

function isDirectExecution(env: Env | NodeJS.ProcessEnv): boolean {
  return env.NODE_ENV !== "test";
}

if (isDirectExecution(process.env)) {
  void runCli().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
