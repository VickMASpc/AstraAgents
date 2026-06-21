import { describe, expect, it, vi } from "vitest";

import { createAdminCommands } from "../src/admin/admin.commands.js";
import { loadEnv } from "../src/config/env.js";
import { initializeDatabaseAt } from "../src/db/migrate.js";
import { createRepositories } from "../src/db/repositories/index.js";
import { AuditService } from "../src/observability/audit.service.js";
import { createLogger } from "../src/observability/logger.js";
import { UsageService } from "../src/observability/usage.service.js";
import { CommandRegistry } from "../src/router/command.registry.js";
import { CommandRouter } from "../src/router/command.router.js";
import { InMemoryRateLimiter } from "../src/router/rateLimits.js";

describe("admin and observability", () => {
  it("admin owner-only gate", async () => {
    const client = initializeDatabaseAt(":memory:");
    const env = loadEnv({ NODE_ENV: "test", JID_HASH_SALT: "salt" });
    const auditService = new AuditService(client.db);
    const usageService = new UsageService(client.db);
    const registry = new CommandRegistry();
    createAdminCommands({ env, db: client.db, auditService, usageService }).forEach((command) => registry.register(command));
    const router = new CommandRouter({ registry });
    const result = await router.route("!admin status", "!", {
      senderId: "usr_1",
      chatId: "chat_1",
      isGroup: false,
      isAdmin: false,
      isOwner: false
    });
    expect(result.code).toBe("permission_denied");
  });

  it("audit event creation", () => {
    const client = initializeDatabaseAt(":memory:");
    const repositories = createRepositories(client.db);
    const user = repositories.users.upsert({ jidHash: "jid_hash_1" });
    const auditService = new AuditService(client.db);
    const id = auditService.record({
      actorUserId: user.id,
      action: "persona_created",
      targetType: "persona",
      targetId: "per_1"
    });
    expect(id).toMatch(/^audit_/);
    expect(auditService.list().items).toHaveLength(1);
  });

  it("no raw JIDs in admin output", async () => {
    const client = initializeDatabaseAt(":memory:");
    const repositories = createRepositories(client.db);
    repositories.users.upsert({ jidHash: "jid_hash_1" });
    const env = loadEnv({ NODE_ENV: "test", JID_HASH_SALT: "salt" });
    const auditService = new AuditService(client.db);
    const usageService = new UsageService(client.db);
    const command = createAdminCommands({ env, db: client.db, auditService, usageService })[0]!;
    const result = await command.execute({
      senderId: "usr_owner",
      chatId: "chat",
      isGroup: false,
      isAdmin: false,
      isOwner: true,
      request: {
        rawText: "!admin users",
        prefix: "!",
        commandName: "admin",
        alias: "admin",
        args: ["users"],
        rawArgs: "users"
      }
    });
    expect(result.reply).not.toContain("s.whatsapp.net");
    expect(result.reply).not.toContain("@g.us");
  });

  it("rate-limit event persistence", async () => {
    const client = initializeDatabaseAt(":memory:");
    const repositories = createRepositories(client.db);
    const user = repositories.users.upsert({ jidHash: "jid_hash_1" });
    const usageService = new UsageService(client.db);
    const registry = new CommandRegistry();
    registry.register({
      metadata: { name: "ping", aliases: [], mode: "system", description: "Ping" },
      execute: () => ({ ok: true, code: "handled", reply: "pong" })
    });
    const limiter = new InMemoryRateLimiter();
    limiter.setPolicy({ key: "ping", maxHits: 1, windowMs: 60_000 });
    const router = new CommandRouter({
      registry,
      rateLimiter: limiter,
      onRateLimitHit: ({ senderId, rateLimitKey }) => {
        usageService.recordRateLimitHit({
          actorUserId: senderId,
          scopeKey: rateLimitKey,
          bucketKey: senderId
        });
      }
    });
    await router.route("!ping", "!", {
      senderId: user.id,
      chatId: "chat",
      isGroup: false,
      isAdmin: false,
      isOwner: false
    });
    await router.route("!ping", "!", {
      senderId: user.id,
      chatId: "chat",
      isGroup: false,
      isAdmin: false,
      isOwner: false
    });
    expect(usageService.listRateLimits().items[0]?.hits).toBe(1);
  });

  it("graceful error formatting and final redaction pass", async () => {
    const env = loadEnv({ NODE_ENV: "test", JID_HASH_SALT: "salt" });
    const logger = createLogger(env);
    const rawError = vi.spyOn(logger.raw, "error");
    logger.error("Failure for 5511999999999@s.whatsapp.net", {
      token: "secret-key"
    });
    expect(JSON.stringify(rawError.mock.calls[0])).not.toContain("5511999999999@s.whatsapp.net");
    expect(JSON.stringify(rawError.mock.calls[0])).not.toContain("secret-key");

    const registry = new CommandRegistry();
    registry.register({
      metadata: { name: "boom", aliases: [], mode: "system", description: "Boom" },
      execute: () => {
        throw new Error("stack");
      }
    });
    const router = new CommandRouter({ registry });
    const result = await router.route("!boom", "!", {
      senderId: "usr_1",
      chatId: "chat",
      isGroup: false,
      isAdmin: false,
      isOwner: false
    });
    expect(result.reply).toBe("Something went wrong. Try again or use !help.");
  });
});
