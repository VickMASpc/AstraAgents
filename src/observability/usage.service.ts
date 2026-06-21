import { desc, eq, sql } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import { createActionId } from "../utils/ids.js";
import { rateLimitEvents, schema, usageEvents } from "../db/schema.js";

type Db = BetterSQLite3Database<typeof schema>;

export class UsageService {
  public constructor(private readonly db: Db) {}

  public recordEvent(params: {
    actorUserId?: string | null;
    groupId?: string | null;
    eventType: string;
    units?: number;
    metadataJson?: string | null;
    now?: Date;
  }) {
    const now = params.now ?? new Date();
    const id = createActionId();
    this.db.insert(usageEvents).values({
      id,
      actorUserId: params.actorUserId ?? null,
      groupId: params.groupId ?? null,
      eventType: params.eventType,
      units: params.units ?? 1,
      metadataJson: params.metadataJson ?? null,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public recordRateLimitHit(params: {
    actorUserId?: string | null;
    scopeKey: string;
    bucketKey: string;
    now?: Date;
  }) {
    const now = params.now ?? new Date();
    const existing = this.db
      .select()
      .from(rateLimitEvents)
      .where(eq(rateLimitEvents.scopeKey, params.scopeKey))
      .orderBy(desc(rateLimitEvents.updatedAt))
      .limit(1)
      .get();

    if (existing && existing.bucketKey === params.bucketKey) {
      this.db
        .update(rateLimitEvents)
        .set({
          hits: existing.hits + 1,
          updatedAt: now
        })
        .where(eq(rateLimitEvents.id, existing.id))
        .run();
      return existing.id;
    }

    const id = createActionId();
    this.db.insert(rateLimitEvents).values({
      id,
      actorUserId: params.actorUserId ?? null,
      scopeKey: params.scopeKey,
      bucketKey: params.bucketKey,
      hits: 1,
      windowStartedAt: now,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public listRateLimits(page = 1, pageSize = 20) {
    const total = this.db.select({ count: sql<number>`count(*)` }).from(rateLimitEvents).get()?.count ?? 0;
    const items = this.db
      .select()
      .from(rateLimitEvents)
      .orderBy(desc(rateLimitEvents.updatedAt))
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
