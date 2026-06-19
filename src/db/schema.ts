import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const appRuntimeState = sqliteTable("app_runtime_state", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});
