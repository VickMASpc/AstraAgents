import { and, desc, eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import { createPersonaId } from "../utils/ids.js";
import { createSlug } from "../utils/text.js";
import {
  personaCapabilities,
  personaMemoryPermissions,
  personas,
  schema
} from "../db/schema.js";
import type { PersonaCapabilities, PersonaMemoryPermissions, PersonaRecord } from "./persona.types.js";

type Db = BetterSQLite3Database<typeof schema>;

const defaultCapabilities: PersonaCapabilities = {
  chatHistory: true,
  profileRead: true,
  userMemoryRead: true,
  groupMemoryRead: true,
  userMemoryWrite: true,
  groupMemoryWrite: true,
  search: true,
  repoAnalysis: true,
  codeReview: true,
  thinking: "standard"
};

const defaultPermissions: PersonaMemoryPermissions = {
  userScope: "normal",
  groupScope: "normal"
};

function mapPersona(db: Db, row: typeof personas.$inferSelect): PersonaRecord {
  const capabilities = db.select().from(personaCapabilities).where(eq(personaCapabilities.personaId, row.id)).limit(1).get();
  const memoryPermissions = db.select().from(personaMemoryPermissions).where(eq(personaMemoryPermissions.personaId, row.id)).limit(1).get();
  return {
    id: row.id,
    ownerUserId: row.ownerUserId,
    groupId: row.groupId,
    scope: row.scope as "user" | "group",
    name: row.name,
    slug: row.slug,
    description: row.description,
    systemInstruction: row.systemInstruction,
    defaultTone: row.defaultTone,
    status: row.status as "active" | "archived" | "deleted",
    capabilities: capabilities
      ? {
          chatHistory: capabilities.chatHistory,
          profileRead: capabilities.profileRead,
          userMemoryRead: capabilities.userMemoryRead,
          groupMemoryRead: capabilities.groupMemoryRead,
          userMemoryWrite: capabilities.userMemoryWrite,
          groupMemoryWrite: capabilities.groupMemoryWrite,
          search: capabilities.search,
          repoAnalysis: capabilities.repoAnalysis,
          codeReview: capabilities.codeReview,
          thinking: capabilities.thinking as "standard" | "deep"
        }
      : defaultCapabilities,
    memoryPermissions: memoryPermissions
      ? {
          userScope: memoryPermissions.userScope as "minimal" | "normal" | "rich",
          groupScope: memoryPermissions.groupScope as "minimal" | "normal" | "rich"
        }
      : defaultPermissions
  };
}

export class PersonaRepository {
  public constructor(private readonly db: Db) {}

  public create(params: {
    ownerUserId?: string | null;
    groupId?: string | null;
    scope: "user" | "group";
    name: string;
    description: string;
    systemInstruction: string;
    defaultTone: string;
    capabilities?: Partial<PersonaCapabilities>;
    memoryPermissions?: Partial<PersonaMemoryPermissions>;
    createdByUserId?: string | null;
    now?: Date;
  }): PersonaRecord {
    const now = params.now ?? new Date();
    const id = createPersonaId();
    const slug = createSlug(params.name);
    this.db.insert(personas).values({
      id,
      ownerUserId: params.ownerUserId ?? null,
      groupId: params.groupId ?? null,
      scope: params.scope,
      name: params.name,
      slug,
      description: params.description,
      systemInstruction: params.systemInstruction,
      defaultTone: params.defaultTone,
      status: "active",
      createdByUserId: params.createdByUserId ?? null,
      createdAt: now,
      updatedAt: now
    }).run();
    this.db.insert(personaCapabilities).values({
      personaId: id,
      ...defaultCapabilities,
      ...params.capabilities,
      createdAt: now,
      updatedAt: now
    }).run();
    this.db.insert(personaMemoryPermissions).values({
      personaId: id,
      ...defaultPermissions,
      ...params.memoryPermissions,
      createdAt: now,
      updatedAt: now
    }).run();
    return this.getById(id)!;
  }

  public getById(id: string): PersonaRecord | undefined {
    const row = this.db.select().from(personas).where(eq(personas.id, id)).limit(1).get();
    return row ? mapPersona(this.db, row) : undefined;
  }

  public getBySlug(scope: "user" | "group", slug: string, ownerUserId?: string, groupId?: string): PersonaRecord | undefined {
    const row =
      scope === "group"
        ? this.db.select().from(personas).where(and(eq(personas.scope, scope), eq(personas.groupId, groupId ?? ""), eq(personas.slug, slug))).limit(1).get()
        : this.db.select().from(personas).where(and(eq(personas.scope, scope), eq(personas.ownerUserId, ownerUserId ?? ""), eq(personas.slug, slug))).limit(1).get();
    return row ? mapPersona(this.db, row) : undefined;
  }

  public list(scope: "user" | "group", ownerUserId?: string, groupId?: string): PersonaRecord[] {
    const rows =
      scope === "group"
        ? this.db.select().from(personas).where(and(eq(personas.scope, scope), eq(personas.groupId, groupId ?? ""))).orderBy(desc(personas.createdAt)).all()
        : this.db.select().from(personas).where(and(eq(personas.scope, scope), eq(personas.ownerUserId, ownerUserId ?? ""))).orderBy(desc(personas.createdAt)).all();
    return rows.map((row) => mapPersona(this.db, row));
  }

  public updateFields(id: string, patch: Partial<Pick<PersonaRecord, "name" | "description" | "systemInstruction" | "defaultTone" | "status">>, now = new Date()): PersonaRecord {
    const update: Record<string, unknown> = { updatedAt: now };
    if (patch.name) {
      update["name"] = patch.name;
      update["slug"] = createSlug(patch.name);
    }
    if (patch.description !== undefined) {
      update["description"] = patch.description;
    }
    if (patch.systemInstruction !== undefined) {
      update["systemInstruction"] = patch.systemInstruction;
    }
    if (patch.defaultTone !== undefined) {
      update["defaultTone"] = patch.defaultTone;
    }
    if (patch.status !== undefined) {
      update["status"] = patch.status;
    }
    this.db.update(personas).set(update).where(eq(personas.id, id)).run();
    return this.getById(id)!;
  }

  public updateCapabilities(id: string, patch: Partial<PersonaCapabilities>, now = new Date()): PersonaRecord {
    this.db.update(personaCapabilities).set({ ...patch, updatedAt: now }).where(eq(personaCapabilities.personaId, id)).run();
    return this.getById(id)!;
  }
}
