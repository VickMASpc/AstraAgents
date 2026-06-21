import { describe, expect, it } from "vitest";

import { initializeDatabaseAt } from "../src/db/migrate.js";

describe("database foundation", () => {
  it("can initialize in memory", () => {
    const client = initializeDatabaseAt(":memory:");
    const tables = client.sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all()
      .map((row) => String((row as { name: string }).name));

    expect(tables).toContain("users");
    expect(tables).toContain("groups");
    expect(tables).toContain("pending_actions");
    expect(tables).toContain("user_profiles");
    expect(tables).toContain("memory_facts");
    expect(tables).toContain("context_use_events");
    client.close();
  });
});
