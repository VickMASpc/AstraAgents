import { desc, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import { createAuditId } from "../utils/ids.js";
import { auditEvents, schema } from "../db/schema.js";

type Db = BetterSQLite3Database<typeof schema>;

export interface AuditRecordInput {
  readonly actorUserId?: string | null;
  readonly groupId?: string | null;
  readonly action: string;
  readonly targetType: string;
  readonly targetId?: string | null;
  readonly detailJson?: string | null;
}

export class AuditService {
  public constructor(private readonly db: Db) {}

  public record(input: AuditRecordInput, now = new Date()): string {
    const id = createAuditId();
    this.db.insert(auditEvents).values({
      id,
      actorUserId: input.actorUserId ?? null,
      groupId: input.groupId ?? null,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      detailJson: input.detailJson ?? null,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public list(page = 1, pageSize = 10) {
    const total = this.db.select({ count: sql<number>`count(*)` }).from(auditEvents).get()?.count ?? 0;
    const items = this.db
      .select()
      .from(auditEvents)
      .orderBy(desc(auditEvents.createdAt))
      .limit(pageSize)
      .offset((Math.max(1, page) - 1) * pageSize)
      .all();

    return {
      page: Math.max(1, page),
      totalItems: total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
      items
    };
  }
}
