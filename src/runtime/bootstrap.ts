import { mkdirSync } from "node:fs";

import type { GoogleGenAI } from "@google/genai";

import type { Env } from "../config/env.js";
import { createLogger, type AppLogger } from "../observability/logger.js";
import { startStatusServer, type StatusServerHandle } from "../server/status-server.js";
import { connectWhatsApp, type WhatsAppConnection } from "../transport/whatsapp.js";

export interface RuntimeDependencies {
  readonly createAiClient: () => GoogleGenAI;
}

export interface RuntimeServices {
  readonly logger: AppLogger;
  readonly statusServer?: StatusServerHandle;
  readonly whatsapp?: WhatsAppConnection;
}

export async function loadRuntime(env: Env, dependencies: RuntimeDependencies): Promise<RuntimeServices> {
  mkdirSync(env.WHATSAPP_AUTH_DIR, { recursive: true });

  const logger = createLogger(env);

  const aiClient = dependencies.createAiClient();
  void aiClient;

  const statusServer = env.PUBLIC_STATUS_SERVER ? startStatusServer(env, logger, new Date()) : undefined;
  const whatsapp = env.NODE_ENV === "test" ? undefined : await connectWhatsApp(env, logger);

  return {
    logger,
    statusServer,
    whatsapp
  };
}
