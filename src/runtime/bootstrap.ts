import { mkdirSync } from "node:fs";

import type { GoogleGenAI } from "@google/genai";

import type { Env } from "../config/env.js";
import { initializeDatabaseAt } from "../db/migrate.js";
import { createLogger, type AppLogger } from "../observability/logger.js";
import { startStatusServer, type StatusServerHandle } from "../server/status-server.js";
import { connectWhatsApp, type WhatsAppConnection } from "../whatsapp/connect.js";
import { createWhatsAppMessageHandler } from "../whatsapp/route.js";
import { createProductionServices, type ProductionServices } from "./composition.js";

export interface RuntimeDependencies {
  readonly createAiClient: () => GoogleGenAI;
}

export interface RuntimeServices {
  readonly logger: AppLogger;
  readonly database?: ReturnType<typeof initializeDatabaseAt>;
  readonly statusServer?: StatusServerHandle;
  readonly whatsapp?: WhatsAppConnection;
  readonly services: ProductionServices;
}

export async function loadRuntime(env: Env, dependencies: RuntimeDependencies): Promise<RuntimeServices> {
  mkdirSync(env.WHATSAPP_AUTH_DIR, { recursive: true });

  const logger = createLogger(env);
  const database = initializeDatabaseAt(env.DATABASE_URL);

  const aiClient = dependencies.createAiClient();
  const services = createProductionServices({ env, database, logger, aiClient });

  const statusServer = env.PUBLIC_STATUS_SERVER ? startStatusServer(env, logger, new Date()) : undefined;
  const whatsapp = env.NODE_ENV === "test"
    ? undefined
    : await connectWhatsApp(env, logger, {
        onMessage: async (message, connection) => {
          const handler = createWhatsAppMessageHandler({
            env,
            logger,
            repositories: services.repositories,
            profileService: services.profileService,
            router: services.router,
            ...connection
          });
          await handler(message);
        }
      });

  return {
    logger,
    database,
    statusServer,
    whatsapp,
    services
  };
}
