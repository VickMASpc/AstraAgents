import { desc, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import type { Env } from "../config/env.js";
import { createSafeEnvSummary } from "../config/env.js";
import type { AuditService } from "../observability/audit.service.js";
import type { UsageService } from "../observability/usage.service.js";
import type { RegisteredCommand } from "../router/command.types.js";
import { paginate } from "../utils/text.js";
import { groups, personas, schema, users } from "../db/schema.js";

type Db = BetterSQLite3Database<typeof schema>;

function formatRows(title: string, rows: readonly string[]): string {
  return [title, ...rows].join("\n");
}

export function createAdminCommands(params: {
  env: Env;
  db: Db;
  auditService: AuditService;
  usageService: UsageService;
}): RegisteredCommand[] {
  return [
    {
      metadata: {
        name: "admin",
        aliases: [],
        mode: "admin",
        description: "Owner diagnostics and administration.",
        ownerOnly: true,
        rateLimitKey: "admin"
      },
      execute: ({ request }) => {
        const action = request.args[0];
        if (action === "status") {
          return {
            ok: true,
            code: "handled",
            reply: JSON.stringify(createSafeEnvSummary(params.env), null, 2)
          };
        }

        if (action === "stats") {
          const userCount = params.db.select({ count: sql<number>`count(*)` }).from(users).get()?.count ?? 0;
          const groupCount = params.db.select({ count: sql<number>`count(*)` }).from(groups).get()?.count ?? 0;
          const personaCount = params.db.select({ count: sql<number>`count(*)` }).from(personas).get()?.count ?? 0;
          return {
            ok: true,
            code: "handled",
            reply: formatRows("Admin Stats", [
              `Users: ${userCount}`,
              `Groups: ${groupCount}`,
              `Personas: ${personaCount}`
            ])
          };
        }

        if (action === "personas") {
          const page = Number.parseInt(request.args[1] ?? "1", 10);
          const rows = params.db.select().from(personas).orderBy(desc(personas.createdAt)).all();
          const window = paginate(rows, page, 10);
          return {
            ok: true,
            code: "handled",
            reply: formatRows(`Admin Personas ${window.page}/${window.totalPages}`, window.items.map((item) => `${item.slug} (${item.scope}) - ${item.status}`))
          };
        }

        if (action === "users") {
          const page = Number.parseInt(request.args[1] ?? "1", 10);
          const rows = params.db.select().from(users).orderBy(desc(users.createdAt)).all();
          const window = paginate(rows, page, 10);
          return {
            ok: true,
            code: "handled",
            reply: formatRows(`Admin Users ${window.page}/${window.totalPages}`, window.items.map((item) => `${item.id} owner=${item.isOwner}`))
          };
        }

        if (action === "groups") {
          const page = Number.parseInt(request.args[1] ?? "1", 10);
          const rows = params.db.select().from(groups).orderBy(desc(groups.createdAt)).all();
          const window = paginate(rows, page, 10);
          return {
            ok: true,
            code: "handled",
            reply: formatRows(`Admin Groups ${window.page}/${window.totalPages}`, window.items.map((item) => `${item.id} archived=${item.isArchived}`))
          };
        }

        if (action === "rate-limits") {
          const window = params.usageService.listRateLimits();
          return {
            ok: true,
            code: "handled",
            reply: formatRows(`Rate Limits ${window.page}/${window.totalPages}`, window.items.map((item) => `${item.scopeKey}:${item.bucketKey} hits=${item.hits}`))
          };
        }

        if (action === "audit") {
          const page = Number.parseInt(request.args[1] ?? "1", 10);
          const window = params.auditService.list(page, 10);
          return {
            ok: true,
            code: "handled",
            reply: formatRows(`Audit ${window.page}/${window.totalPages}`, window.items.map((item) => `${item.action} ${item.targetType} ${item.targetId ?? ""}`.trim()))
          };
        }

        return {
          ok: false,
          code: "invalid_arguments",
          reply: "Unknown admin command."
        };
      }
    }
  ];
}
