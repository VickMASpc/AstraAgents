import { describe, expect, it, vi } from "vitest";

import { loadEnv } from "../src/config/env.js";
import { initializeDatabaseAt } from "../src/db/migrate.js";
import { createRepositories } from "../src/db/repositories/index.js";
import { groups, groupMembers, users } from "../src/db/schema.js";
import type { AppLogger } from "../src/observability/logger.js";
import { ProfileService } from "../src/profiles/profile.service.js";
import { MessageDeduplicator } from "../src/whatsapp/incoming.js";
import { createWhatsAppMessageHandler } from "../src/whatsapp/route.js";

function createLoggerStub() {
  const logger: AppLogger = {
    raw: {} as AppLogger["raw"],
    child: () => logger,
    fatal: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    trace: vi.fn()
  };

  return logger;
}

function createHandler(params: {
  env?: Record<string, string | number | boolean>;
  route?: ReturnType<typeof vi.fn>;
  sendMessage?: ReturnType<typeof vi.fn>;
  groupMetadata?: {
    id: string;
    subject?: string;
    participants?: readonly { id: string; admin?: "admin" | "superadmin" | null }[];
  };
} = {}) {
  const database = initializeDatabaseAt(":memory:");
  const repositories = createRepositories(database.db);
  const logger = createLoggerStub();
  const route = params.route ?? vi.fn(async () => ({ ok: true, code: "handled" as const, reply: "done" }));
  const sendMessage = params.sendMessage ?? vi.fn(async () => undefined);
  const groupMetadataCache = params.groupMetadata
    ? { get: vi.fn(async () => params.groupMetadata) }
    : undefined;
  const handler = createWhatsAppMessageHandler({
    env: loadEnv({
      NODE_ENV: "test",
      JID_HASH_SALT: "salt",
      BOT_PREFIX: "!",
      ...params.env
    }),
    logger,
    repositories,
    profileService: new ProfileService(repositories),
    router: { route } as never,
    socket: { sendMessage },
    deduplicator: new MessageDeduplicator(),
    groupMetadataCache: groupMetadataCache as never
  });

  return {
    database,
    repositories,
    logger,
    route,
    sendMessage,
    groupMetadataCache,
    handler
  };
}

describe("WhatsApp message routing", () => {
  it("routes private commands, persists identity, and sends the reply", async () => {
    const { database, route, sendMessage, handler } = createHandler();
    const message = {
      key: { id: "message-1", remoteJid: "5511999999999@s.whatsapp.net" },
      pushName: "User",
      message: { conversation: "!help" }
    };

    await handler(message);

    expect(route).toHaveBeenCalledTimes(1);
    expect(route).toHaveBeenCalledWith(
      "!help",
      "!",
      expect.objectContaining({
        senderId: expect.stringMatching(/^usr_/),
        chatId: expect.stringMatching(/^usr_/),
        isGroup: false,
        isAdmin: false,
        isOwner: false,
        quotedText: null
      })
    );
    expect(sendMessage).toHaveBeenCalledWith(
      "5511999999999@s.whatsapp.net",
      { text: "done" },
      { quoted: message }
    );

    const persistedUser = database.db.select().from(users).all()[0];
    expect(persistedUser?.jidHash).toMatch(/^jid_/);
    database.close();
  });

  it("routes group commands, records membership, and passes owner/admin flags", async () => {
    const { database, route, sendMessage, handler } = createHandler({
      env: {
        OWNER_NUMBERS: "5511888888888"
      },
      groupMetadata: {
        id: "12345@g.us",
        subject: "Study Group",
        participants: [
          {
            id: "5511888888888@s.whatsapp.net",
            admin: "superadmin"
          }
        ]
      }
    });
    const message = {
      key: {
        id: "message-2",
        remoteJid: "12345@g.us",
        participant: "5511888888888@s.whatsapp.net"
      },
      pushName: "Admin",
      message: {
        conversation: "!menu"
      }
    };

    await handler(message);

    expect(route).toHaveBeenCalledTimes(1);
    expect(route).toHaveBeenCalledWith(
      "!menu",
      "!",
      expect.objectContaining({
        isGroup: true,
        isAdmin: true,
        isOwner: true
      })
    );
    expect(sendMessage).toHaveBeenCalledWith("12345@g.us", { text: "done" }, { quoted: message });

    const persistedGroup = database.db.select().from(groups).all()[0];
    const persistedMembership = database.db.select().from(groupMembers).all()[0];
    expect(persistedGroup?.subject).toBe("Study Group");
    expect(persistedMembership?.role).toBe("admin");
    database.close();
  });

  it("ignores non-command messages", async () => {
    const { database, route, sendMessage, handler } = createHandler();

    await handler({
      key: { id: "message-3", remoteJid: "5511999999999@s.whatsapp.net" },
      message: { conversation: "hello there" }
    });

    expect(route).not.toHaveBeenCalled();
    expect(sendMessage).not.toHaveBeenCalled();
    database.close();
  });

  it("deduplicates repeated messages", async () => {
    const { database, route, sendMessage, handler } = createHandler();
    const message = {
      key: { id: "message-4", remoteJid: "5511999999999@s.whatsapp.net" },
      message: { conversation: "!help" }
    };

    await handler(message);
    await handler(message);

    expect(route).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledTimes(1);
    database.close();
  });

  it("extracts quoted text for commands", async () => {
    const { database, route, handler } = createHandler();

    await handler({
      key: { id: "message-5", remoteJid: "5511999999999@s.whatsapp.net" },
      message: {
        extendedTextMessage: {
          text: "!menu",
          contextInfo: {
            quotedMessage: {
              conversation: "quoted body"
            }
          }
        }
      }
    });

    expect(route).toHaveBeenCalledWith(
      "!menu",
      "!",
      expect.objectContaining({ quotedText: "quoted body" })
    );
    database.close();
  });

  it("chunks long replies", async () => {
    const longReply = "abcdefgh";
    const { database, sendMessage, handler } = createHandler({
      env: {
        AI_REPLY_CHUNK_SIZE: "3"
      },
      route: vi.fn(async () => ({ ok: true, code: "handled" as const, reply: longReply }))
    });

    await handler({
      key: { id: "message-6", remoteJid: "5511999999999@s.whatsapp.net" },
      message: { conversation: "!help" }
    });

    expect(sendMessage).toHaveBeenCalledTimes(3);
    expect(sendMessage.mock.calls.map((call) => call[1])).toEqual([
      { text: "abc" },
      { text: "def" },
      { text: "gh" }
    ]);
    database.close();
  });

  it("does not log raw JIDs", async () => {
    const { database, logger, handler } = createHandler();
    const message = {
      key: { id: "message-7", remoteJid: "5511999999999@s.whatsapp.net" },
      message: { conversation: "!help" }
    };

    await handler(message);

    const serializedCalls = JSON.stringify([
      (logger.debug as unknown as { mock: { calls: unknown[][] } }).mock.calls,
      (logger.error as unknown as { mock: { calls: unknown[][] } }).mock.calls
    ]);
    expect(serializedCalls).not.toContain("5511999999999@s.whatsapp.net");
    expect(serializedCalls).not.toContain("5511888888888@s.whatsapp.net");
    database.close();
  });
});
