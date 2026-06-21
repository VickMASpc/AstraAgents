import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore
} from "@whiskeysockets/baileys";

import type { Env } from "../config/env.js";
import type { AppLogger } from "../observability/logger.js";
import { GroupMetadataCache } from "./groupMetadata.js";
import { loadWhatsAppAuthState } from "./auth.js";
import { MessageDeduplicator } from "./incoming.js";
import type { WhatsAppMessageLike } from "./types.js";

export interface WhatsAppConnectionOptions {
  readonly onMessage?: (
    message: WhatsAppMessageLike,
    connection: Pick<WhatsAppConnection, "socket" | "groupMetadataCache" | "deduplicator">
  ) => Promise<void>;
}

export interface WhatsAppConnection {
  readonly socket: ReturnType<typeof makeWASocket>;
  readonly groupMetadataCache: GroupMetadataCache;
  readonly deduplicator: MessageDeduplicator;
  close(): Promise<void>;
}

function getDisconnectStatusCode(error: unknown): number | undefined {
  if (
    error &&
    typeof error === "object" &&
    "output" in error &&
    error.output &&
    typeof error.output === "object" &&
    "statusCode" in error.output
  ) {
    return error.output.statusCode as number | undefined;
  }

  return undefined;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export async function connectWhatsApp(
  env: Env,
  logger: AppLogger,
  options: WhatsAppConnectionOptions = {},
  attempt = 0
): Promise<WhatsAppConnection> {
  const { state, saveCreds } = await loadWhatsAppAuthState(env.WHATSAPP_AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion();

  const socket = makeWASocket({
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger.raw)
    },
    printQRInTerminal: env.WHATSAPP_PRINT_QR,
    version,
    logger: logger.raw
  });

  const deduplicator = new MessageDeduplicator();
  const groupMetadataCache = new GroupMetadataCache(socket, logger);
  const routeContext = { socket, groupMetadataCache, deduplicator };
  socket.ev.on("creds.update", saveCreds);
  socket.ev.on("messages.upsert", ({ messages, type }) => {
    if (type !== "notify" || !options.onMessage) {
      return;
    }

    for (const message of messages) {
      void options
        .onMessage(message as unknown as WhatsAppMessageLike, routeContext)
        .catch((error: unknown) => logger.error("Unhandled WhatsApp message handler failure", { err: error }));
    }
  });

  socket.ev.on("connection.update", async (update) => {
    if (update.connection === "open") {
      logger.info("WhatsApp connection established");
      return;
    }

    if (update.connection !== "close") {
      return;
    }

    const statusCode = getDisconnectStatusCode(update.lastDisconnect?.error);
    if (statusCode === DisconnectReason.loggedOut) {
      logger.error("WhatsApp session logged out");
      return;
    }

    const backoffMs = Math.min(30_000, 1_000 * 2 ** Math.min(attempt, 5));
    logger.warn("WhatsApp connection closed", { statusCode, retryInMs: backoffMs });
    await wait(backoffMs);
    await connectWhatsApp(env, logger, options, attempt + 1);
  });

  if (env.WHATSAPP_PAIRING_NUMBER.trim().length > 0 && !state.creds.registered) {
    await socket.requestPairingCode(env.WHATSAPP_PAIRING_NUMBER.trim());
    logger.info("WhatsApp pairing code generated");
  }

  return {
    socket,
    groupMetadataCache,
    deduplicator,
    close: async () => {
      socket.end(undefined);
    }
  };
}
