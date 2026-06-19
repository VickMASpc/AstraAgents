export interface ParsedCommand {
  readonly commandName: string;
  readonly commandAlias: string;
  readonly args: string[];
  readonly rawArgs: string;
}

export interface PaginationWindow<T> {
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly totalPages: number;
  readonly items: T[];
}

export function normalizeAlias(input: string): string {
  return input.trim().toLowerCase().replaceAll(/[_\s]+/g, "-");
}

export function splitCommand(input: string): ParsedCommand {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    return {
      commandName: "",
      commandAlias: "",
      args: [],
      rawArgs: ""
    };
  }

  const tokens = tokenizeQuotedInput(trimmed);
  const [commandName = "", ...args] = tokens;

  const rawArgs = trimmed.slice(commandName.length).trim();

  return {
    commandName,
    commandAlias: normalizeAlias(commandName),
    args,
    rawArgs
  };
}

function tokenizeQuotedInput(input: string): string[] {
  const result: string[] = [];
  let current = "";
  let quote: '"' | "'" | null = null;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (char === undefined) {
      continue;
    }

    if ((char === '"' || char === "'") && quote === null) {
      quote = char;
      continue;
    }

    if (quote !== null && char === quote) {
      quote = null;
      continue;
    }

    if (quote === null && /\s/.test(char)) {
      if (current.length > 0) {
        result.push(current);
        current = "";
      }
      continue;
    }

    current += char;
  }

  if (current.length > 0) {
    result.push(current);
  }

  return result;
}

export function paginate<T>(items: readonly T[], page: number, pageSize: number): PaginationWindow<T> {
  const normalizedPageSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / normalizedPageSize));
  const normalizedPage = Math.min(Math.max(1, page), totalPages);
  const start = (normalizedPage - 1) * normalizedPageSize;
  return {
    page: normalizedPage,
    pageSize: normalizedPageSize,
    totalItems,
    totalPages,
    items: [...items.slice(start, start + normalizedPageSize)]
  };
}

export function safeTruncate(input: string, maxLength: number, suffix = "…"): string {
  if (input.length <= maxLength) {
    return input;
  }

  if (maxLength <= suffix.length) {
    return suffix.slice(0, maxLength);
  }

  return `${input.slice(0, maxLength - suffix.length)}${suffix}`;
}

export function createSlug(input: string): string {
  return input
    .normalize("NFKD")
    .replaceAll(/[^\w\s-]/g, "")
    .trim()
    .toLowerCase()
    .replaceAll(/[\s_]+/g, "-")
    .replaceAll(/-+/g, "-");
}

export function quotedTextFallback(primary: string | null | undefined, fallback: string): string {
  const trimmedPrimary = primary?.trim() ?? "";
  return trimmedPrimary.length > 0 ? trimmedPrimary : fallback;
}

export function parsePipeDelimitedInput(input: string): string[] {
  return input
    .split("|")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function chunkText(input: string, maxChunkSize: number): string[] {
  if (maxChunkSize <= 0) {
    return [input];
  }

  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < input.length) {
    chunks.push(input.slice(cursor, cursor + maxChunkSize));
    cursor += maxChunkSize;
  }
  return chunks.length > 0 ? chunks : [""];
}
