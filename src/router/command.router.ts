import { parseCommandInput } from "./command.parser.js";
import { CommandRegistry } from "./command.registry.js";
import { getPermissionDenial } from "./permissions.js";
import { InMemoryRateLimiter } from "./rateLimits.js";
import type {
  CommandAccessContext,
  CommandResult,
  RegisteredCommand
} from "./command.types.js";
import { AppError } from "../utils/errors.js";

export interface CommandRouterOptions {
  readonly registry: CommandRegistry;
  readonly rateLimiter?: InMemoryRateLimiter;
  readonly onRateLimitHit?: (params: { senderId: string; rateLimitKey: string }) => void;
  readonly onCommandRejected?: (params: { senderId: string; reason: string; commandName: string }) => void;
}

export class CommandRouter {
  private readonly registry: CommandRegistry;
  private readonly rateLimiter?: InMemoryRateLimiter;
  private readonly onRateLimitHit?: CommandRouterOptions["onRateLimitHit"];
  private readonly onCommandRejected?: CommandRouterOptions["onCommandRejected"];

  public constructor(options: CommandRouterOptions) {
    this.registry = options.registry;
    this.rateLimiter = options.rateLimiter;
    this.onRateLimitHit = options.onRateLimitHit;
    this.onCommandRejected = options.onCommandRejected;
  }

  public async route(
    rawText: string,
    prefix: string,
    context: CommandAccessContext
  ): Promise<CommandResult> {
    const request = parseCommandInput(rawText, prefix);
    if (!request) {
      return { ok: false, code: "ignored" };
    }

    const command = this.registry.resolve(request.alias);
    if (!command) {
      const suggestions = this.registry
        .list()
        .map((entry) => entry.metadata.name)
        .filter((name) => name.startsWith(request.alias[0] ?? ""))
        .slice(0, 3);
      return {
        ok: false,
        code: "unknown_command",
        reply:
          suggestions.length > 0
            ? `Unknown command: ${request.commandName}. Try: ${suggestions.map((name) => `${prefix}${name}`).join(", ")}`
            : `Unknown command: ${request.commandName}. Try ${prefix}menu or ${prefix}help.`
      };
    }

    const denied = getPermissionDenial(command.metadata, context);
    if (denied) {
      this.onCommandRejected?.({
        senderId: context.senderId,
        reason: "permission_denied",
        commandName: request.commandName
      });
      return {
        ok: false,
        code: "permission_denied",
        reply: denied
      };
    }

    const rateLimitResult = this.consumeRateLimitIfNeeded(command, context);
    if (rateLimitResult) {
      return rateLimitResult;
    }

    try {
      return await command.execute({
        ...context,
        request
      });
    } catch (error) {
      if (error instanceof AppError) {
        return {
          ok: false,
          code: "invalid_arguments",
          reply: error.message
        };
      }
      return {
        ok: false,
        code: "invalid_arguments",
        reply: "Something went wrong. Try again or use !help."
      };
    }
  }

  private consumeRateLimitIfNeeded(
    command: RegisteredCommand,
    context: CommandAccessContext
  ): CommandResult | null {
    const rateLimitKey = command.metadata.rateLimitKey ?? command.metadata.name;
    if (!this.rateLimiter) {
      return null;
    }

    const decision = this.rateLimiter.consume(rateLimitKey, context.senderId);
    if (decision.allowed) {
      return null;
    }

    this.onRateLimitHit?.({
      senderId: context.senderId,
      rateLimitKey
    });
    const retryAfterSeconds = Math.ceil(decision.retryAfterMs / 1000);
    return {
      ok: false,
      code: "rate_limited",
      reply: `Rate limit exceeded. Try again in ${retryAfterSeconds}s.`
    };
  }
}
