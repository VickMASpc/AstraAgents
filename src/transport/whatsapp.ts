import fs from "node:fs";

import makeWASocket, { DisconnectReason, fetchLatestBaileysVersion, makeCacheableSignalKeyStore, useMultiFileAuthState } from "@whiskeysockets/baileys";

import type { Env } from "../config/env.js";
import type { AppLogger } from "../observability/logger.js";

export interface WhatsAppConnection {
  readonly socket: ReturnType<typeof makeWASocket>;
  readonly close: () => Promise<void>;
}

export async function connectWhatsApp(env: Env, logger: AppLogger): Promise<WhatsAppConnection> {
  fs.mkdirSync(env.WHATSAPP_AUTH_DIR, { recursive: true });

  const { state, saveCreds } = await useMultiFileAuthState(env.WHATSAPP_AUTH_DIR);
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

  socket.ev.on("creds.update", saveCreds);

  socket.ev.on("connection.update", async (update) => {
    if (update.connection === "open") {
      logger.info("WhatsApp connection established");
    }

    if (update.connection === "close") {
      const lastDisconnectError = update.lastDisconnect?.error;
      const statusCode =
        lastDisconnectError !== null &&
        typeof lastDisconnectError === "object" &&
        "output" in lastDisconnectError &&
        lastDisconnectError.output !== null &&
        typeof lastDisconnectError.output === "object" &&
        "statusCode" in lastDisconnectError.output
          ? (lastDisconnectError.output.statusCode as number | undefined)
          : undefined;
      if (statusCode !== DisconnectReason.loggedOut) {
        logger.warn("WhatsApp connection closed", { statusCode });
      } else {
        logger.error("WhatsApp session logged out");
      }
    }
  });

  if (env.WHATSAPP_PAIRING_NUMBER.trim().length > 0 && !socket.authState.creds.registered) {
    const pairingCode = await socket.requestPairingCode(env.WHATSAPP_PAIRING_NUMBER.trim());
    logger.info("WhatsApp pairing code generated", { pairingCode });
  }

  return {
    socket,
    close: async () => {
      socket.end(undefined);
    }
  };
}
