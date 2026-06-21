import { and, desc, eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import { createActionId, createChatId, createMessageId, createSummaryId } from "../utils/ids.js";
import { createSlug } from "../utils/text.js";
import {
  activePersonaChats,
  personaChatMessages,
  personaChats,
  personaChatSummaries,
  schema
} from "../db/schema.js";
import type { PersonaChatRecord } from "./chat.types.js";

type Db = BetterSQLite3Database<typeof schema>;

function mapChat(row: typeof personaChats.$inferSelect): PersonaChatRecord {
  return {
    id: row.id,
    personaId: row.personaId,
    ownerUserId: row.ownerUserId,
    groupId: row.groupId,
    scope: row.scope as "user" | "group",
    slug: row.slug,
    title: row.title,
    status: row.status as "active" | "archived" | "deleted"
  };
}

export class ChatRepository {
  public constructor(private readonly db: Db) {}

  public create(params: {
    personaId: string;
    ownerUserId?: string | null;
    groupId?: string | null;
    scope: "user" | "group";
    title: string;
    createdByUserId?: string | null;
    now?: Date;
  }): PersonaChatRecord {
    const now = params.now ?? new Date();
    const id = createChatId();
    this.db.insert(personaChats).values({
      id,
      personaId: params.personaId,
      ownerUserId: params.ownerUserId ?? null,
      groupId: params.groupId ?? null,
      scope: params.scope,
      slug: createSlug(params.title),
      title: params.title,
      status: "active",
      createdByUserId: params.createdByUserId ?? null,
      createdAt: now,
      updatedAt: now
    }).run();
    return this.getById(id)!;
  }

  public getById(id: string) {
    const row = this.db.select().from(personaChats).where(eq(personaChats.id, id)).limit(1).get();
    return row ? mapChat(row) : undefined;
  }

  public getBySlug(scope: "user" | "group", slug: string, ownerUserId?: string, groupId?: string) {
    const row =
      scope === "group"
        ? this.db.select().from(personaChats).where(and(eq(personaChats.scope, scope), eq(personaChats.groupId, groupId ?? ""), eq(personaChats.slug, slug))).limit(1).get()
        : this.db.select().from(personaChats).where(and(eq(personaChats.scope, scope), eq(personaChats.ownerUserId, ownerUserId ?? ""), eq(personaChats.slug, slug))).limit(1).get();
    return row ? mapChat(row) : undefined;
  }

  public list(scope: "user" | "group", ownerUserId?: string, groupId?: string, personaId?: string) {
    const base =
      scope === "group"
        ? this.db.select().from(personaChats).where(and(eq(personaChats.scope, scope), eq(personaChats.groupId, groupId ?? ""))).orderBy(desc(personaChats.updatedAt)).all()
        : this.db.select().from(personaChats).where(and(eq(personaChats.scope, scope), eq(personaChats.ownerUserId, ownerUserId ?? ""))).orderBy(desc(personaChats.updatedAt)).all();
    return base.filter((row) => (personaId ? row.personaId === personaId : true)).map(mapChat);
  }

  public update(id: string, patch: Partial<Pick<PersonaChatRecord, "title" | "status">>, now = new Date()) {
    this.db.update(personaChats).set({
      ...(patch.title ? { title: patch.title, slug: createSlug(patch.title) } : {}),
      ...(patch.status ? { status: patch.status } : {}),
      updatedAt: now
    }).where(eq(personaChats.id, id)).run();
    return this.getById(id)!;
  }

  public addMessage(chatId: string, role: "user" | "model", content: string, contextJson?: string, now = new Date()) {
    const id = createMessageId();
    this.db.insert(personaChatMessages).values({
      id,
      chatId,
      role,
      content,
      contextJson: contextJson ?? null,
      createdAt: now,
      updatedAt: now
    }).run();
    this.db.update(personaChats).set({ updatedAt: now }).where(eq(personaChats.id, chatId)).run();
    return id;
  }

  public listMessages(chatId: string) {
    return this.db.select().from(personaChatMessages).where(eq(personaChatMessages.chatId, chatId)).orderBy(personaChatMessages.createdAt).all();
  }

  public clearMessages(chatId: string) {
    return this.db.delete(personaChatMessages).where(eq(personaChatMessages.chatId, chatId)).run().changes;
  }

  public setSummary(chatId: string, summary: string, now = new Date()) {
    const existing = this.db.select().from(personaChatSummaries).where(eq(personaChatSummaries.chatId, chatId)).limit(1).get();
    if (existing) {
      this.db.update(personaChatSummaries).set({ summary, updatedAt: now }).where(eq(personaChatSummaries.id, existing.id)).run();
      return existing.id;
    }
    const id = createSummaryId();
    this.db.insert(personaChatSummaries).values({
      id,
      chatId,
      summary,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public getSummary(chatId: string) {
    return this.db.select().from(personaChatSummaries).where(eq(personaChatSummaries.chatId, chatId)).limit(1).get();
  }

  public setActivePointer(params: {
    ownerUserId?: string | null;
    groupId?: string | null;
    scope: "user" | "group";
    personaId: string;
    chatId: string;
    now?: Date;
  }) {
    const now = params.now ?? new Date();
    const existing =
      params.scope === "group"
        ? this.db.select().from(activePersonaChats).where(and(eq(activePersonaChats.scope, params.scope), eq(activePersonaChats.groupId, params.groupId ?? ""), eq(activePersonaChats.personaId, params.personaId))).limit(1).get()
        : this.db.select().from(activePersonaChats).where(and(eq(activePersonaChats.scope, params.scope), eq(activePersonaChats.ownerUserId, params.ownerUserId ?? ""), eq(activePersonaChats.personaId, params.personaId))).limit(1).get();
    if (existing) {
      this.db.update(activePersonaChats).set({ chatId: params.chatId, updatedAt: now }).where(eq(activePersonaChats.id, existing.id)).run();
      return existing.id;
    }
    const id = createActionId();
    this.db.insert(activePersonaChats).values({
      id,
      ownerUserId: params.ownerUserId ?? null,
      groupId: params.groupId ?? null,
      scope: params.scope,
      personaId: params.personaId,
      chatId: params.chatId,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public getActivePointer(scope: "user" | "group", personaId: string, ownerUserId?: string, groupId?: string) {
    return scope === "group"
      ? this.db.select().from(activePersonaChats).where(and(eq(activePersonaChats.scope, scope), eq(activePersonaChats.groupId, groupId ?? ""), eq(activePersonaChats.personaId, personaId))).limit(1).get()
      : this.db.select().from(activePersonaChats).where(and(eq(activePersonaChats.scope, scope), eq(activePersonaChats.ownerUserId, ownerUserId ?? ""), eq(activePersonaChats.personaId, personaId))).limit(1).get();
  }
}
