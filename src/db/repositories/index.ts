import { and, desc, eq } from "drizzle-orm";
import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";

import {
  createContextUseId,
  createCodeReviewId,
  createDeepResearchArtifactId,
  createDeepResearchRunId,
  createGoogleCallId,
  createGroupId,
  createGroupProfileId,
  createGroupMemberId,
  createMemoryFactId,
  createPendingId,
  createPrivacyId,
  createProfileFactId,
  createRepoFileId,
  createRepoReportId,
  createResearchReportId,
  createResearchSourceId,
  createUserGroupProfileId,
  createUserId,
  createUserProfileId
} from "../../utils/ids.js";
import {
  codeReviews,
  contextUseEvents,
  deepResearchArtifacts,
  deepResearchRuns,
  googleAiCalls,
  groupProfiles,
  groups,
  groupMembers,
  memoryFacts,
  pendingActions,
  personaChats,
  privacySettings,
  profileFacts,
  repoFiles,
  repoReports,
  researchReports,
  researchSources,
  schema,
  userGroupProfiles,
  userProfiles,
  users
} from "../schema.js";

type Db = BetterSQLite3Database<typeof schema>;

export class UsersRepository {
  public constructor(private readonly db: Db) {}

  public upsert(params: {
    jidHash: string;
    displayName?: string | null;
    isOwner?: boolean;
    now?: Date;
  }): { id: string; jidHash: string } {
    const now = params.now ?? new Date();
    const existing = this.db.select().from(users).where(eq(users.jidHash, params.jidHash)).limit(1).get();

    if (existing) {
      this.db
        .update(users)
        .set({
          displayName: params.displayName ?? existing.displayName,
          isOwner: params.isOwner ?? existing.isOwner,
          updatedAt: now
        })
        .where(eq(users.id, existing.id))
        .run();
      return { id: existing.id, jidHash: existing.jidHash };
    }

    const id = createUserId();
    this.db.insert(users).values({
      id,
      jidHash: params.jidHash,
      displayName: params.displayName ?? null,
      isOwner: params.isOwner ?? false,
      createdAt: now,
      updatedAt: now
    }).run();
    return { id, jidHash: params.jidHash };
  }
}

export class GroupsRepository {
  public constructor(private readonly db: Db) {}

  public upsert(params: { jidHash: string; subject?: string | null; now?: Date }): { id: string; jidHash: string } {
    const now = params.now ?? new Date();
    const existing = this.db.select().from(groups).where(eq(groups.jidHash, params.jidHash)).limit(1).get();
    if (existing) {
      this.db.update(groups).set({
        subject: params.subject ?? existing.subject,
        updatedAt: now
      }).where(eq(groups.id, existing.id)).run();
      return { id: existing.id, jidHash: existing.jidHash };
    }

    const id = createGroupId();
    this.db.insert(groups).values({
      id,
      jidHash: params.jidHash,
      subject: params.subject ?? null,
      createdAt: now,
      updatedAt: now
    }).run();
    return { id, jidHash: params.jidHash };
  }
}

export class GroupMembersRepository {
  public constructor(private readonly db: Db) {}

  public upsert(params: {
    groupId: string;
    userId: string;
    role?: "member" | "admin" | "superadmin";
    isActive?: boolean;
    joinedAt?: Date;
    now?: Date;
  }): { id: string; groupId: string; userId: string } {
    const now = params.now ?? new Date();
    const joinedAt = params.joinedAt ?? now;
    const existing = this.db
      .select()
      .from(groupMembers)
      .where(and(eq(groupMembers.groupId, params.groupId), eq(groupMembers.userId, params.userId)))
      .limit(1)
      .get();

    if (existing) {
      this.db
        .update(groupMembers)
        .set({
          role: params.role ?? existing.role,
          isActive: params.isActive ?? existing.isActive,
          updatedAt: now
        })
        .where(eq(groupMembers.id, existing.id))
        .run();
      return { id: existing.id, groupId: existing.groupId, userId: existing.userId };
    }

    const id = createGroupMemberId();
    this.db.insert(groupMembers).values({
      id,
      groupId: params.groupId,
      userId: params.userId,
      role: params.role ?? "member",
      isActive: params.isActive ?? true,
      joinedAt,
      createdAt: now,
      updatedAt: now
    }).run();
    return { id, groupId: params.groupId, userId: params.userId };
  }
}

export class PendingActionsRepository {
  public constructor(private readonly db: Db) {}

  public create(params: {
    token: string;
    actionType: string;
    payloadJson: string;
    actorUserId?: string | null;
    groupId?: string | null;
    expiresAt: Date;
    now?: Date;
  }): { id: string; token: string } {
    const now = params.now ?? new Date();
    const id = createPendingId();
    this.db.insert(pendingActions).values({
      id,
      token: params.token,
      actionType: params.actionType,
      actorUserId: params.actorUserId ?? null,
      groupId: params.groupId ?? null,
      payloadJson: params.payloadJson,
      expiresAt: params.expiresAt,
      createdAt: now,
      updatedAt: now
    }).run();
    return { id, token: params.token };
  }

  public getByToken(token: string) {
    return this.db.select().from(pendingActions).where(eq(pendingActions.token, token)).limit(1).get();
  }

  public updateStatus(token: string, status: "confirmed" | "cancelled", now = new Date()) {
    this.db.update(pendingActions).set({
      status,
      resolvedAt: now,
      updatedAt: now
    }).where(eq(pendingActions.token, token)).run();
  }
}

export interface GoogleAiCallRecord {
  readonly feature: string;
  readonly requestKind: string;
  readonly model: string;
  readonly toolsRequested: readonly string[];
  readonly toolsUsed: readonly string[];
  readonly finishReason?: string | null;
  readonly blocked: boolean;
  readonly latencyMs: number;
  readonly promptTokenCount?: number | null;
  readonly candidateTokenCount?: number | null;
  readonly thoughtTokenCount?: number | null;
  readonly toolUsePromptTokenCount?: number | null;
  readonly totalTokenCount?: number | null;
  readonly promptChars: number;
  readonly responseChars: number;
  readonly success: boolean;
  readonly userHash?: string | null;
  readonly groupHash?: string | null;
  readonly errorCode?: string | null;
  readonly metadataJson?: string | null;
}

export class GoogleAiCallsRepository {
  public constructor(private readonly db: Db) {}

  public create(record: GoogleAiCallRecord, now = new Date()): string {
    const id = createGoogleCallId();
    this.db.insert(googleAiCalls).values({
      id,
      feature: record.feature,
      requestKind: record.requestKind,
      model: record.model,
      toolsRequestedJson: JSON.stringify(record.toolsRequested),
      toolsUsedJson: JSON.stringify(record.toolsUsed),
      finishReason: record.finishReason ?? null,
      blocked: record.blocked,
      latencyMs: record.latencyMs,
      promptTokenCount: record.promptTokenCount ?? null,
      candidateTokenCount: record.candidateTokenCount ?? null,
      thoughtTokenCount: record.thoughtTokenCount ?? null,
      toolUsePromptTokenCount: record.toolUsePromptTokenCount ?? null,
      totalTokenCount: record.totalTokenCount ?? null,
      promptChars: record.promptChars,
      responseChars: record.responseChars,
      success: record.success,
      userHash: record.userHash ?? null,
      groupHash: record.groupHash ?? null,
      errorCode: record.errorCode ?? null,
      metadataJson: record.metadataJson ?? null,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }
}

export class ProfilesRepository {
  public constructor(private readonly db: Db) {}

  public ensureUserProfile(userId: string, now = new Date()) {
    const existing = this.db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1).get();
    if (existing) {
      return existing;
    }

    const created = {
      id: createUserProfileId(),
      userId,
      privacyMode: "normal",
      createdAt: now,
      updatedAt: now
    } as const;
    this.db.insert(userProfiles).values(created).run();
    return created;
  }

  public ensureGroupProfile(groupId: string, now = new Date()) {
    const existing = this.db.select().from(groupProfiles).where(eq(groupProfiles.groupId, groupId)).limit(1).get();
    if (existing) {
      return existing;
    }

    const created = {
      id: createGroupProfileId(),
      groupId,
      privacyMode: "normal",
      adminPolicy: "rich",
      createdAt: now,
      updatedAt: now
    } as const;
    this.db.insert(groupProfiles).values(created).run();
    return created;
  }

  public ensureUserGroupProfile(userId: string, groupId: string, now = new Date()) {
    const existing = this.db.select().from(userGroupProfiles).where(and(
      eq(userGroupProfiles.userId, userId),
      eq(userGroupProfiles.groupId, groupId)
    )).limit(1).get();
    if (existing) {
      return existing;
    }

    const created = {
      id: createUserGroupProfileId(),
      userId,
      groupId,
      privacyMode: "normal",
      createdAt: now,
      updatedAt: now
    } as const;
    this.db.insert(userGroupProfiles).values(created).run();
    return created;
  }

  public createProfileFact(params: {
    ownerScope: "user" | "group" | "user-group";
    ownerUserId?: string | null;
    groupId?: string | null;
    userGroupProfileId?: string | null;
    fact: string;
    source: string;
    confidence?: number;
    sensitivity?: "low" | "medium" | "high";
    reason?: string | null;
    explicit?: boolean;
    expiresAt?: Date | null;
    now?: Date;
  }) {
    const now = params.now ?? new Date();
    const id = createProfileFactId();
    this.db.insert(profileFacts).values({
      id,
      ownerScope: params.ownerScope,
      ownerUserId: params.ownerUserId ?? null,
      groupId: params.groupId ?? null,
      userGroupProfileId: params.userGroupProfileId ?? null,
      fact: params.fact,
      source: params.source,
      confidence: params.confidence ?? 50,
      sensitivity: params.sensitivity ?? "low",
      reason: params.reason ?? null,
      explicit: params.explicit ?? false,
      expiresAt: params.expiresAt ?? null,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public listProfileFacts(params: {
    ownerUserId?: string;
    groupId?: string;
    userGroupProfileId?: string;
  }) {
    if (params.userGroupProfileId) {
      return this.db.select().from(profileFacts).where(eq(profileFacts.userGroupProfileId, params.userGroupProfileId)).all();
    }
    if (params.groupId && params.ownerUserId) {
      return this.db.select().from(profileFacts).where(and(
        eq(profileFacts.ownerUserId, params.ownerUserId),
        eq(profileFacts.groupId, params.groupId)
      )).all();
    }
    if (params.groupId) {
      return this.db.select().from(profileFacts).where(eq(profileFacts.groupId, params.groupId)).all();
    }
    if (params.ownerUserId) {
      return this.db.select().from(profileFacts).where(eq(profileFacts.ownerUserId, params.ownerUserId)).all();
    }
    return [];
  }
}

export class MemoryRepository {
  public constructor(private readonly db: Db) {}

  public add(params: {
    scope: "user" | "group";
    ownerUserId?: string | null;
    groupId?: string | null;
    content: string;
    source: string;
    confidence?: number;
    sensitivity?: "low" | "medium" | "high";
    explicit?: boolean;
    reviewedAt?: Date | null;
    now?: Date;
  }) {
    const now = params.now ?? new Date();
    const id = createMemoryFactId();
    this.db.insert(memoryFacts).values({
      id,
      scope: params.scope,
      ownerUserId: params.ownerUserId ?? null,
      groupId: params.groupId ?? null,
      content: params.content,
      source: params.source,
      confidence: params.confidence ?? 50,
      sensitivity: params.sensitivity ?? "low",
      explicit: params.explicit ?? true,
      reviewedAt: params.reviewedAt ?? null,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public list(params: { scope: "user" | "group"; ownerUserId?: string; groupId?: string }) {
    if (params.scope === "group" && params.groupId) {
      return this.db.select().from(memoryFacts).where(eq(memoryFacts.groupId, params.groupId)).orderBy(desc(memoryFacts.createdAt)).all();
    }
    if (params.scope === "user" && params.ownerUserId) {
      return this.db.select().from(memoryFacts).where(eq(memoryFacts.ownerUserId, params.ownerUserId)).orderBy(desc(memoryFacts.createdAt)).all();
    }
    return [];
  }

  public getById(id: string) {
    return this.db.select().from(memoryFacts).where(eq(memoryFacts.id, id)).limit(1).get();
  }

  public delete(id: string): boolean {
    const result = this.db.delete(memoryFacts).where(eq(memoryFacts.id, id)).run();
    return result.changes > 0;
  }

  public clear(params: { scope: "user" | "group"; ownerUserId?: string; groupId?: string }): number {
    if (params.scope === "group" && params.groupId) {
      return this.db.delete(memoryFacts).where(eq(memoryFacts.groupId, params.groupId)).run().changes;
    }
    if (params.scope === "user" && params.ownerUserId) {
      return this.db.delete(memoryFacts).where(eq(memoryFacts.ownerUserId, params.ownerUserId)).run().changes;
    }
    return 0;
  }
}

export class PrivacyRepository {
  public constructor(private readonly db: Db) {}

  public get(scopeType: "user" | "group", ownerUserId?: string, groupId?: string): string {
    const filters =
      scopeType === "group" && groupId
        ? and(eq(privacySettings.scopeType, scopeType), eq(privacySettings.groupId, groupId), eq(privacySettings.settingKey, "privacy_mode"))
        : and(eq(privacySettings.scopeType, scopeType), eq(privacySettings.ownerUserId, ownerUserId ?? ""), eq(privacySettings.settingKey, "privacy_mode"));
    const row = this.db.select().from(privacySettings).where(filters).limit(1).get();
    return row?.settingValue ?? "normal";
  }

  public set(scopeType: "user" | "group", mode: string, ownerUserId?: string, groupId?: string, now = new Date()) {
    const existing =
      scopeType === "group" && groupId
        ? this.db.select().from(privacySettings).where(and(
            eq(privacySettings.scopeType, scopeType),
            eq(privacySettings.groupId, groupId),
            eq(privacySettings.settingKey, "privacy_mode")
          )).limit(1).get()
        : this.db.select().from(privacySettings).where(and(
            eq(privacySettings.scopeType, scopeType),
            eq(privacySettings.ownerUserId, ownerUserId ?? ""),
            eq(privacySettings.settingKey, "privacy_mode")
          )).limit(1).get();

    if (existing) {
      this.db.update(privacySettings).set({ settingValue: mode, updatedAt: now }).where(eq(privacySettings.id, existing.id)).run();
      return existing.id;
    }

    const id = createPrivacyId();
    this.db.insert(privacySettings).values({
      id,
      scopeType,
      ownerUserId: ownerUserId ?? null,
      groupId: groupId ?? null,
      settingKey: "privacy_mode",
      settingValue: mode,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }
}

export class ContextUseRepository {
  public constructor(private readonly db: Db) {}

  public record(params: {
    actorUserId?: string | null;
    groupId?: string | null;
    scope: string;
    usedContextJson: string;
    now?: Date;
  }) {
    const now = params.now ?? new Date();
    const id = createContextUseId();
    this.db.insert(contextUseEvents).values({
      id,
      actorUserId: params.actorUserId ?? null,
      groupId: params.groupId ?? null,
      scope: params.scope,
      usedContextJson: params.usedContextJson,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public latestFor(actorUserId?: string, groupId?: string) {
    if (groupId) {
      return this.db.select().from(contextUseEvents).where(eq(contextUseEvents.groupId, groupId)).orderBy(desc(contextUseEvents.createdAt)).limit(1).get();
    }
    if (actorUserId) {
      return this.db.select().from(contextUseEvents).where(eq(contextUseEvents.actorUserId, actorUserId)).orderBy(desc(contextUseEvents.createdAt)).limit(1).get();
    }
    return undefined;
  }
}

export class ResearchRepository {
  public constructor(private readonly db: Db) {}

  public createReport(params: {
    chatId?: string | null;
    topic: string;
    kind: "research" | "deepresearch";
    report: string;
    status?: string;
    now?: Date;
  }) {
    const now = params.now ?? new Date();
    const id = createResearchReportId();
    this.db.insert(researchReports).values({
      id,
      chatId: params.chatId ?? null,
      topic: params.topic,
      kind: params.kind,
      report: params.report,
      status: params.status ?? "complete",
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public addSource(params: { reportId: string; title: string; url: string; snippet?: string | null; now?: Date }) {
    const now = params.now ?? new Date();
    const id = createResearchSourceId();
    this.db.insert(researchSources).values({
      id,
      reportId: params.reportId,
      title: params.title,
      url: params.url,
      snippet: params.snippet ?? null,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public latestSourcesByChat(chatId: string) {
    const report = this.db
      .select()
      .from(researchReports)
      .where(eq(researchReports.chatId, chatId))
      .orderBy(desc(researchReports.createdAt))
      .limit(1)
      .get();
    if (!report) {
      return [];
    }
    return this.db.select().from(researchSources).where(eq(researchSources.reportId, report.id)).all();
  }

  public createDeepResearchRun(params: { chatId?: string | null; topic: string; status?: string; finalReportId?: string | null; now?: Date }) {
    const now = params.now ?? new Date();
    const id = createDeepResearchRunId();
    this.db.insert(deepResearchRuns).values({
      id,
      chatId: params.chatId ?? null,
      topic: params.topic,
      status: params.status ?? "complete",
      finalReportId: params.finalReportId ?? null,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public addDeepResearchArtifact(params: { runId: string; stage: string; status: string; content: string; now?: Date }) {
    const now = params.now ?? new Date();
    const id = createDeepResearchArtifactId();
    this.db.insert(deepResearchArtifacts).values({
      id,
      runId: params.runId,
      stage: params.stage,
      status: params.status,
      content: params.content,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public listArtifacts(runId: string) {
    return this.db.select().from(deepResearchArtifacts).where(eq(deepResearchArtifacts.runId, runId)).all();
  }
}

export class RepoAnalysisRepository {
  public constructor(private readonly db: Db) {}

  public createRepoReport(params: { chatId?: string | null; url: string; kind: "repo" | "review"; report: string; now?: Date }) {
    const now = params.now ?? new Date();
    const id = createRepoReportId();
    this.db.insert(repoReports).values({
      id,
      chatId: params.chatId ?? null,
      url: params.url,
      kind: params.kind,
      report: params.report,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public addRepoFile(params: { reportId: string; path: string; content: string; now?: Date }) {
    const now = params.now ?? new Date();
    const id = createRepoFileId();
    this.db.insert(repoFiles).values({
      id,
      reportId: params.reportId,
      path: params.path,
      content: params.content,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }

  public createCodeReview(params: { chatId?: string | null; inputKind: "repo" | "pasted"; target: string; review: string; now?: Date }) {
    const now = params.now ?? new Date();
    const id = createCodeReviewId();
    this.db.insert(codeReviews).values({
      id,
      chatId: params.chatId ?? null,
      inputKind: params.inputKind,
      target: params.target,
      review: params.review,
      createdAt: now,
      updatedAt: now
    }).run();
    return id;
  }
}

export function createRepositories(db: Db) {
  return {
    users: new UsersRepository(db),
    groups: new GroupsRepository(db),
    groupMembers: new GroupMembersRepository(db),
    pendingActions: new PendingActionsRepository(db),
    googleAiCalls: new GoogleAiCallsRepository(db),
    profiles: new ProfilesRepository(db),
    memory: new MemoryRepository(db),
    privacy: new PrivacyRepository(db),
    contextUse: new ContextUseRepository(db),
    research: new ResearchRepository(db),
    repoAnalysis: new RepoAnalysisRepository(db)
  };
}
