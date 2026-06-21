import { normalizeAlias, splitCommand } from "../utils/text.js";
import type { CommandRequest } from "./command.types.js";

export function parseCommandInput(input: string, prefix: string): CommandRequest | null {
  const trimmed = input.trim();
  if (!trimmed.startsWith(prefix)) {
    return null;
  }

  const withoutPrefix = trimmed.slice(prefix.length).trim();
  const parsed = splitCommand(withoutPrefix);
  if (parsed.commandAlias.length === 0) {
    return null;
  }

  return {
    rawText: input,
    prefix,
    commandName: parsed.commandName,
    alias: normalizeAlias(parsed.commandAlias),
    args: parsed.args,
    rawArgs: parsed.rawArgs
  };
}
