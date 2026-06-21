import { describe, expect, it, vi } from "vitest";

const socketState = vi.hoisted(() => {
  const listeners = new Map<string, (payload: unknown) => void>();
  const socket = {
    ev: {
      on: vi.fn((event: string, callback: (payload: unknown) => void) => {
        listeners.set(event, callback);
      })
    },
    end: vi.fn(),
    requestPairingCode: vi.fn(async () => "123456"),
    groupMetadata: vi.fn(async () => ({ id: "12345@g.us" })),
    sendMessage: vi.fn(async () => undefined)
  };

  return {
    listeners,
    socket
  };
});

vi.mock("@whiskeysockets/baileys", () => ({
  default: vi.fn(() => socketState.socket),
  DisconnectReason: { loggedOut: 401 },
  fetchLatestBaileysVersion: vi.fn(async () => ({ version: [1, 0, 0] })),
  makeCacheableSignalKeyStore: vi.fn(() => ({})),
  makeWASocket: vi.fn(() => socketState.socket)
}));

vi.mock("../src/whatsapp/auth.js", () => ({
  loadWhatsAppAuthState: vi.fn(async () => ({
    state: {
      creds: { registered: true },
      keys: {}
    },
    saveCreds: vi.fn()
  }))
}));

import { loadEnv } from "../src/config/env.js";
import { createLogger } from "../src/observability/logger.js";
import { connectWhatsApp } from "../src/whatsapp/connect.js";

describe("WhatsApp connection wiring", () => {
  it("subscribes to messages.upsert and forwards notify messages to the handler", async () => {
    const env = loadEnv({ NODE_ENV: "test", JID_HASH_SALT: "salt", WHATSAPP_PRINT_QR: "false" });
    const logger = createLogger(env);
    const onMessage = vi.fn(async () => undefined);

    await connectWhatsApp(env, logger, { onMessage });

    expect(socketState.socket.ev.on).toHaveBeenCalledWith("messages.upsert", expect.any(Function));
    expect(socketState.socket.ev.on).toHaveBeenCalledWith("connection.update", expect.any(Function));

    const messagesUpsert = socketState.listeners.get("messages.upsert");
    expect(messagesUpsert).toBeDefined();

    await messagesUpsert?.({
      type: "notify",
      messages: [
        {
          key: {
            id: "message-1",
            remoteJid: "5511999999999@s.whatsapp.net"
          },
          message: {
            conversation: "!menu"
          }
        }
      ]
    });

    expect(onMessage).toHaveBeenCalledTimes(1);
    expect(onMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        key: expect.objectContaining({ id: "message-1" })
      }),
      expect.objectContaining({
        socket: socketState.socket,
        deduplicator: expect.any(Object),
        groupMetadataCache: expect.any(Object)
      })
    );
  });
});
