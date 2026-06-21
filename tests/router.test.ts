import { describe, expect, it } from "vitest";

import { createSystemCommands } from "../src/commands/system.commands.js";
import { formatMenuPage } from "../src/menus/menu.presenter.js";
import { MenuService } from "../src/menus/menu.service.js";
import { parseCommandInput } from "../src/router/command.parser.js";
import { CommandRegistry } from "../src/router/command.registry.js";
import { CommandRouter } from "../src/router/command.router.js";
import { InMemoryRateLimiter } from "../src/router/rateLimits.js";
import type { RegisteredCommand } from "../src/router/command.types.js";

const baseContext = {
  senderId: "usr_1",
  chatId: "chat_1",
  isGroup: false,
  isAdmin: false,
  isOwner: false
} as const;

function buildRegistry(extraCommands: RegisteredCommand[] = []): CommandRegistry {
  const registry = new CommandRegistry();
  for (const command of createSystemCommands({ registry })) {
    registry.register(command);
  }

  for (const command of extraCommands) {
    registry.register(command);
  }

  return registry;
}

describe("router", () => {
  it("parses prefixed commands", () => {
    expect(parseCommandInput('!help "personas"', "!")).toEqual({
      rawText: '!help "personas"',
      prefix: "!",
      commandName: "help",
      alias: "help",
      args: ["personas"],
      rawArgs: '"personas"'
    });
  });

  it("resolves aliases", async () => {
    const router = new CommandRouter({
      registry: buildRegistry()
    });

    const result = await router.route("!h personas", "!", baseContext);
    expect(result.ok).toBe(true);
    expect(result.reply).toContain("Persona commands");
  });

  it("returns unknown command errors", async () => {
    const router = new CommandRouter({
      registry: buildRegistry()
    });

    const result = await router.route("!wat", "!", baseContext);
    expect(result.code).toBe("unknown_command");
  });

  it("enforces group, private, admin, and owner gates", async () => {
    const gatedCommands: RegisteredCommand[] = [
      {
        metadata: {
          name: "group-only",
          aliases: [],
          mode: "system",
          description: "group",
          groupOnly: true
        },
        execute: () => ({ ok: true, code: "handled", reply: "ok" })
      },
      {
        metadata: {
          name: "private-only",
          aliases: [],
          mode: "system",
          description: "private",
          privateOnly: true
        },
        execute: () => ({ ok: true, code: "handled", reply: "ok" })
      },
      {
        metadata: {
          name: "admin-only",
          aliases: [],
          mode: "admin",
          description: "admin",
          adminOnly: true
        },
        execute: () => ({ ok: true, code: "handled", reply: "ok" })
      },
      {
        metadata: {
          name: "owner-only",
          aliases: [],
          mode: "admin",
          description: "owner",
          ownerOnly: true
        },
        execute: () => ({ ok: true, code: "handled", reply: "ok" })
      }
    ];
    const router = new CommandRouter({ registry: buildRegistry(gatedCommands) });

    expect((await router.route("!group-only", "!", baseContext)).code).toBe("permission_denied");
    expect(
      (await router.route("!private-only", "!", { ...baseContext, isGroup: true })).code
    ).toBe("permission_denied");
    expect((await router.route("!admin-only", "!", { ...baseContext, isGroup: true })).code).toBe(
      "permission_denied"
    );
    expect((await router.route("!owner-only", "!", baseContext)).code).toBe("permission_denied");
  });

  it("denies when rate limit is exceeded", async () => {
    const registry = buildRegistry();
    const limiter = new InMemoryRateLimiter();
    limiter.setPolicy({
      key: "confirm-action",
      maxHits: 1,
      windowMs: 60_000
    });
    const router = new CommandRouter({
      registry,
      rateLimiter: limiter
    });

    expect((await router.route("!confirm one", "!", baseContext)).ok).toBe(true);
    const denied = await router.route("!confirm two", "!", baseContext);
    expect(denied.code).toBe("rate_limited");
  });

  it("formats paginated menus", () => {
    const registry = buildRegistry([
      {
        metadata: {
          name: "alpha",
          aliases: ["a"],
          mode: "system",
          description: "alpha"
        },
        execute: () => ({ ok: true, code: "handled", reply: "ok" })
      },
      {
        metadata: {
          name: "beta",
          aliases: ["b"],
          mode: "system",
          description: "beta"
        },
        execute: () => ({ ok: true, code: "handled", reply: "ok" })
      }
    ]);

    const output = formatMenuPage(new MenuService(registry).getPage(1, 2));
    expect(output).toContain("Menu 1/");
    expect(output).toContain("alpha");
  });

  it("routes confirm and cancel commands", async () => {
    const router = new CommandRouter({
      registry: buildRegistry(),
      rateLimiter: new InMemoryRateLimiter()
    });

    expect((await router.route("!confirm token-1", "!", baseContext)).reply).toBe("Confirmed token-1");
    expect((await router.route("!cancel token-1", "!", baseContext)).reply).toBe("Cancelled token-1");
  });
});
