import { z } from "zod";

import type { PendingActionsRepository } from "../db/repositories/index.js";
import type { GoogleAiService } from "../google-ai/google-ai.service.js";
import { AppError } from "../utils/errors.js";
import { paginate } from "../utils/text.js";
import { personaDraftSchema } from "./persona.schemas.js";
import { PersonaRepository } from "./persona.repository.js";
import type { PersonaDraft, PersonaRecord } from "./persona.types.js";

const compactSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  instruction: z.string().min(1),
  tone: z.string().min(1)
});

export class PersonaService {
  public constructor(
    private readonly repository: PersonaRepository,
    private readonly pendingActions: PendingActionsRepository,
    private readonly googleAi: GoogleAiService
  ) {}

  public parseCompactCreate(rawArgs: string) {
    const values: Record<string, string> = {};
    const regex = /(\w+)="([^"]*)"/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(rawArgs)) !== null) {
      const [, key, value] = match;
      if (key) {
        values[key] = value ?? "";
      }
    }
    return compactSchema.safeParse(values);
  }

  public createManual(params: {
    ownerUserId?: string;
    groupId?: string;
    scope: "user" | "group";
    name: string;
    description: string;
    systemInstruction: string;
    defaultTone: string;
    createdByUserId?: string;
  }): PersonaRecord {
    const existing = this.repository.getBySlug(params.scope, params.name.toLowerCase().replaceAll(" ", "-"), params.ownerUserId, params.groupId);
    if (existing) {
      throw new AppError("Persona name already exists in this scope.", "DUPLICATE_PERSONA");
    }
    return this.repository.create(params);
  }

  public async createAiDraft(params: {
    ownerUserId?: string;
    groupId?: string;
    scope: "user" | "group";
    goal: string;
    actorUserId?: string;
  }) {
    const result = await this.googleAi.generateStructured({
      feature: "persona-draft",
      prompt: params.goal,
      systemInstruction:
        "Draft a practical persona with concise fields and safe defaults for capabilities.",
      schema: personaDraftSchema
    });
    const token = `draft_${Date.now().toString(36)}`;
    this.pendingActions.create({
      token,
      actionType: "persona-draft-create",
      actorUserId: params.actorUserId ?? null,
      groupId: params.groupId ?? null,
      payloadJson: JSON.stringify({
        ownerUserId: params.ownerUserId,
        groupId: params.groupId,
        scope: params.scope,
        draft: result.data
      }),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000)
    });
    return {
      token,
      draft: result.data as PersonaDraft
    };
  }

  public confirmDraft(payloadJson: string): PersonaRecord {
    const payload = JSON.parse(payloadJson) as {
      ownerUserId?: string;
      groupId?: string;
      scope: "user" | "group";
      draft: PersonaDraft;
    };
    return this.createManual({
      ownerUserId: payload.ownerUserId,
      groupId: payload.groupId,
      scope: payload.scope,
      name: payload.draft.name,
      description: payload.draft.description,
      systemInstruction: payload.draft.systemInstruction,
      defaultTone: payload.draft.defaultTone
    });
  }

  public list(scope: "user" | "group", ownerUserId?: string, groupId?: string, page = 1, pageSize = 10) {
    return paginate(this.repository.list(scope, ownerUserId, groupId), page, pageSize);
  }

  public get(scope: "user" | "group", slug: string, ownerUserId?: string, groupId?: string) {
    return this.repository.getBySlug(scope, slug, ownerUserId, groupId);
  }

  public edit(persona: PersonaRecord, field: "name" | "description" | "systemInstruction" | "defaultTone", value: string) {
    if (value.trim().length === 0) {
      throw new AppError("Value cannot be empty.", "INVALID_PERSONA_EDIT");
    }
    return this.repository.updateFields(persona.id, { [field]: value } as never);
  }

  public clone(persona: PersonaRecord, name?: string) {
    return this.createManual({
      ownerUserId: persona.ownerUserId ?? undefined,
      groupId: persona.groupId ?? undefined,
      scope: persona.scope,
      name: name ?? `${persona.name} Copy`,
      description: persona.description,
      systemInstruction: persona.systemInstruction,
      defaultTone: persona.defaultTone
    });
  }

  public archive(persona: PersonaRecord) {
    return this.repository.updateFields(persona.id, { status: "archived" });
  }

  public restore(persona: PersonaRecord) {
    return this.repository.updateFields(persona.id, { status: "active" });
  }

  public markDeleted(persona: PersonaRecord) {
    return this.repository.updateFields(persona.id, { status: "deleted" });
  }

  public updateCapability(persona: PersonaRecord, key: string, value: string | boolean) {
    const allowed = new Set([
      "chatHistory",
      "profileRead",
      "userMemoryRead",
      "groupMemoryRead",
      "userMemoryWrite",
      "groupMemoryWrite",
      "search",
      "repoAnalysis",
      "codeReview",
      "thinking"
    ]);
    if (!allowed.has(key)) {
      throw new AppError("Invalid capability.", "INVALID_CAPABILITY");
    }
    return this.repository.updateCapabilities(persona.id, { [key]: value } as never);
  }
}
