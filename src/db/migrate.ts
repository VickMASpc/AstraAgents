import fs from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";

import { loadEnv } from "../config/env.js";

function resolveSqlitePath(databaseUrl: string): string {
  if (!databaseUrl.startsWith("file:")) {
    throw new Error("Only sqlite file: DATABASE_URL values are supported.");
  }

  return databaseUrl.slice("file:".length);
}

function ensureDirectory(filePath: string): void {
  const directory = path.dirname(filePath);
  fs.mkdirSync(directory, { recursive: true });
}

const env = loadEnv();
const sqlitePath = resolveSqlitePath(env.DATABASE_URL);
ensureDirectory(sqlitePath);

const database = new Database(sqlitePath);

database.exec(`
  CREATE TABLE IF NOT EXISTS app_runtime_state (
    id TEXT PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    value TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

database.close();
