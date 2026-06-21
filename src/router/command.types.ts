export type CommandMode = "system" | "help" | "menu" | "admin";

export interface CommandMetadata {
  readonly name: string;
  readonly aliases: readonly string[];
  readonly mode: CommandMode;
  readonly description: string;
  readonly groupOnly?: boolean;
  readonly privateOnly?: boolean;
  readonly adminOnly?: boolean;
  readonly ownerOnly?: boolean;
  readonly rateLimitKey?: string;
}

export interface CommandRequest {
  readonly rawText: string;
  readonly prefix: string;
  readonly commandName: string;
  readonly alias: string;
  readonly args: readonly string[];
  readonly rawArgs: string;
}

export interface CommandAccessContext {
  readonly senderId: string;
  readonly chatId: string;
  readonly isGroup: boolean;
  readonly isAdmin: boolean;
  readonly isOwner: boolean;
  readonly quotedText?: string | null;
}

export interface CommandExecutionContext extends CommandAccessContext {
  readonly request: CommandRequest;
}

export interface CommandResult {
  readonly ok: boolean;
  readonly reply?: string;
  readonly code?:
    | "handled"
    | "ignored"
    | "unknown_command"
    | "permission_denied"
    | "rate_limited"
    | "invalid_arguments";
}

export interface RegisteredCommand {
  readonly metadata: CommandMetadata;
  execute(context: CommandExecutionContext): Promise<CommandResult> | CommandResult;
}

export interface RateLimitPolicy {
  readonly key: string;
  readonly windowMs: number;
  readonly maxHits: number;
}
