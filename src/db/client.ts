import fs from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import { schema } from "./schema.js";

export interface DatabaseClient {
  readonly sqlite: Database.Database;
  readonly db: BetterSQLite3Database<typeof schema>;
  close(): void;
}

export function isInMemoryDatabase(databaseUrl: string): boolean {
  return databaseUrl === ":memory:" || databaseUrl === "file::memory:";
}

export function resolveSqlitePath(databaseUrl: string): string {
  if (databaseUrl === ":memory:") {
    return databaseUrl;
  }

  if (!databaseUrl.startsWith("file:")) {
    throw new Error("Only sqlite DATABASE_URL values using :memory: or file: are supported.");
  }

  return databaseUrl.slice("file:".length);
}

function ensureSqliteDirectory(databaseUrl: string): void {
  if (isInMemoryDatabase(databaseUrl)) {
    return;
  }

  const sqlitePath = resolveSqlitePath(databaseUrl);
  if (sqlitePath === ":memory:" || sqlitePath.startsWith(":memory:?")) {
    return;
  }

  fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
}

export function createDatabaseClient(databaseUrl: string): DatabaseClient {
  ensureSqliteDirectory(databaseUrl);
  const sqlitePath = resolveSqlitePath(databaseUrl);
  const sqlite = new Database(sqlitePath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");

  return {
    sqlite,
    db: drizzle(sqlite, { schema }),
    close: () => sqlite.close()
  };
}
