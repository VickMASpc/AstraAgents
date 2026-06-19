import pino, { stdSerializers, type Logger, type LoggerOptions, type SerializedError } from "pino";

import type { Env } from "../config/env.js";
import { redactObjectDeep } from "../security/redaction.js";

export interface AppLogger {
  readonly raw: Logger;
  child(bindings: Record<string, unknown>): AppLogger;
  fatal(message: string, context?: Record<string, unknown>): void;
  error(message: string, context?: Record<string, unknown>): void;
  warn(message: string, context?: Record<string, unknown>): void;
  info(message: string, context?: Record<string, unknown>): void;
  debug(message: string, context?: Record<string, unknown>): void;
  trace(message: string, context?: Record<string, unknown>): void;
}

function serializeError(error: unknown): SerializedError | undefined {
  if (!(error instanceof Error)) {
    return undefined;
  }

  return stdSerializers.err(error);
}

class SafeLogger implements AppLogger {
  public constructor(public readonly raw: Logger) {}

  public child(bindings: Record<string, unknown>): AppLogger {
    return new SafeLogger(this.raw.child(redactObjectDeep(bindings)));
  }

  public fatal(message: string, context?: Record<string, unknown>): void {
    this.raw.fatal(redactLogContext(context), message);
  }

  public error(message: string, context?: Record<string, unknown>): void {
    this.raw.error(redactLogContext(context), message);
  }

  public warn(message: string, context?: Record<string, unknown>): void {
    this.raw.warn(redactLogContext(context), message);
  }

  public info(message: string, context?: Record<string, unknown>): void {
    this.raw.info(redactLogContext(context), message);
  }

  public debug(message: string, context?: Record<string, unknown>): void {
    this.raw.debug(redactLogContext(context), message);
  }

  public trace(message: string, context?: Record<string, unknown>): void {
    this.raw.trace(redactLogContext(context), message);
  }
}

function redactLogContext(context?: Record<string, unknown>): Record<string, unknown> {
  return redactObjectDeep(context ?? {});
}

export function createLogger(env: Env, options?: LoggerOptions): AppLogger {
  const logger = pino({
    level: env.LOG_LEVEL,
    base: {
      service: env.BOT_NAME
    },
    serializers: {
      err: serializeError
    },
    ...options
  });

  return new SafeLogger(logger);
}
