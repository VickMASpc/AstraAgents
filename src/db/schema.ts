import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
};

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    jidHash: text("jid_hash").notNull().unique(),
    displayName: text("display_name"),
    isOwner: integer("is_owner", { mode: "boolean" }).notNull().default(false),
    ...timestamps
  },
  (table) => ({
    jidHashIndex: uniqueIndex("users_jid_hash_idx").on(table.jidHash)
  })
);

export const groups = sqliteTable(
  "groups",
  {
    id: text("id").primaryKey(),
    jidHash: text("jid_hash").notNull().unique(),
    subject: text("subject"),
    isArchived: integer("is_archived", { mode: "boolean" }).notNull().default(false),
    ...timestamps
  },
  (table) => ({
    jidHashIndex: uniqueIndex("groups_jid_hash_idx").on(table.jidHash)
  })
);

export const groupMembers = sqliteTable(
  "group_members",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id").notNull().references(() => groups.id),
    userId: text("user_id").notNull().references(() => users.id),
    role: text("role").notNull().default("member"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    joinedAt: integer("joined_at", { mode: "timestamp_ms" }).notNull(),
    ...timestamps
  },
  (table) => ({
    membershipIndex: uniqueIndex("group_members_group_user_idx").on(table.groupId, table.userId)
  })
);

export const privacySettings = sqliteTable("privacy_settings", {
  id: text("id").primaryKey(),
  scopeType: text("scope_type").notNull(),
  ownerUserId: text("owner_user_id").references(() => users.id),
  groupId: text("group_id").references(() => groups.id),
  settingKey: text("setting_key").notNull(),
  settingValue: text("setting_value").notNull(),
  ...timestamps
});

export const usageEvents = sqliteTable("usage_events", {
  id: text("id").primaryKey(),
  actorUserId: text("actor_user_id").references(() => users.id),
  groupId: text("group_id").references(() => groups.id),
  eventType: text("event_type").notNull(),
  units: integer("units").notNull().default(1),
  metadataJson: text("metadata_json"),
  ...timestamps
});

export const auditEvents = sqliteTable("audit_events", {
  id: text("id").primaryKey(),
  actorUserId: text("actor_user_id").references(() => users.id),
  groupId: text("group_id").references(() => groups.id),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id"),
  detailJson: text("detail_json"),
  ...timestamps
});

export const rateLimitEvents = sqliteTable("rate_limit_events", {
  id: text("id").primaryKey(),
  actorUserId: text("actor_user_id").references(() => users.id),
  scopeKey: text("scope_key").notNull(),
  bucketKey: text("bucket_key").notNull(),
  hits: integer("hits").notNull().default(1),
  windowStartedAt: integer("window_started_at", { mode: "timestamp_ms" }).notNull(),
  ...timestamps
});

export const googleAiCalls = sqliteTable("google_ai_calls", {
  id: text("id").primaryKey(),
  feature: text("feature").notNull(),
  requestKind: text("request_kind").notNull(),
  model: text("model").notNull(),
  toolsRequestedJson: text("tools_requested_json").notNull().default("[]"),
  toolsUsedJson: text("tools_used_json").notNull().default("[]"),
  finishReason: text("finish_reason"),
  blocked: integer("blocked", { mode: "boolean" }).notNull().default(false),
  latencyMs: integer("latency_ms").notNull().default(0),
  promptTokenCount: integer("prompt_token_count"),
  candidateTokenCount: integer("candidate_token_count"),
  thoughtTokenCount: integer("thought_token_count"),
  toolUsePromptTokenCount: integer("tool_use_prompt_token_count"),
  totalTokenCount: integer("total_token_count"),
  promptChars: integer("prompt_chars").notNull().default(0),
  responseChars: integer("response_chars").notNull().default(0),
  success: integer("success", { mode: "boolean" }).notNull().default(true),
  userHash: text("user_hash"),
  groupHash: text("group_hash"),
  errorCode: text("error_code"),
  metadataJson: text("metadata_json"),
  ...timestamps
});

export const pendingActions = sqliteTable("pending_actions", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  actionType: text("action_type").notNull(),
  actorUserId: text("actor_user_id").references(() => users.id),
  groupId: text("group_id").references(() => groups.id),
  payloadJson: text("payload_json").notNull(),
  status: text("status").notNull().default("pending"),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  resolvedAt: integer("resolved_at", { mode: "timestamp_ms" }),
  ...timestamps
});

export const userProfiles = sqliteTable("user_profiles", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id).unique(),
  privacyMode: text("privacy_mode").notNull().default("normal"),
  ...timestamps
});

export const groupProfiles = sqliteTable("group_profiles", {
  id: text("id").primaryKey(),
  groupId: text("group_id").notNull().references(() => groups.id).unique(),
  privacyMode: text("privacy_mode").notNull().default("normal"),
  adminPolicy: text("admin_policy").notNull().default("rich"),
  ...timestamps
});

export const userGroupProfiles = sqliteTable(
  "user_group_profiles",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id),
    groupId: text("group_id").notNull().references(() => groups.id),
    privacyMode: text("privacy_mode").notNull().default("normal"),
    ...timestamps
  },
  (table) => ({
    userGroupIndex: uniqueIndex("user_group_profiles_user_group_idx").on(table.userId, table.groupId)
  })
);

export const profileFacts = sqliteTable("profile_facts", {
  id: text("id").primaryKey(),
  ownerScope: text("owner_scope").notNull(),
  ownerUserId: text("owner_user_id").references(() => users.id),
  groupId: text("group_id").references(() => groups.id),
  userGroupProfileId: text("user_group_profile_id").references(() => userGroupProfiles.id),
  fact: text("fact").notNull(),
  source: text("source").notNull(),
  confidence: integer("confidence").notNull().default(50),
  sensitivity: text("sensitivity").notNull().default("low"),
  reason: text("reason"),
  explicit: integer("explicit", { mode: "boolean" }).notNull().default(false),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }),
  ...timestamps
});

export const memoryFacts = sqliteTable("memory_facts", {
  id: text("id").primaryKey(),
  scope: text("scope").notNull(),
  ownerUserId: text("owner_user_id").references(() => users.id),
  groupId: text("group_id").references(() => groups.id),
  content: text("content").notNull(),
  source: text("source").notNull(),
  confidence: integer("confidence").notNull().default(50),
  sensitivity: text("sensitivity").notNull().default("low"),
  explicit: integer("explicit", { mode: "boolean" }).notNull().default(true),
  reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
  ...timestamps
});

export const contextUseEvents = sqliteTable("context_use_events", {
  id: text("id").primaryKey(),
  actorUserId: text("actor_user_id").references(() => users.id),
  groupId: text("group_id").references(() => groups.id),
  scope: text("scope").notNull(),
  usedContextJson: text("used_context_json").notNull(),
  ...timestamps
});

export const personas = sqliteTable(
  "personas",
  {
    id: text("id").primaryKey(),
    ownerUserId: text("owner_user_id").references(() => users.id),
    groupId: text("group_id").references(() => groups.id),
    scope: text("scope").notNull(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull(),
    systemInstruction: text("system_instruction").notNull(),
    defaultTone: text("default_tone").notNull(),
    status: text("status").notNull().default("active"),
    createdByUserId: text("created_by_user_id").references(() => users.id),
    ...timestamps
  },
  (table) => ({
    personaScopeSlugIndex: uniqueIndex("personas_scope_slug_idx").on(
      table.scope,
      table.ownerUserId,
      table.groupId,
      table.slug
    )
  })
);

export const personaCapabilities = sqliteTable("persona_capabilities", {
  personaId: text("persona_id").primaryKey().references(() => personas.id),
  chatHistory: integer("chat_history", { mode: "boolean" }).notNull().default(true),
  profileRead: integer("profile_read", { mode: "boolean" }).notNull().default(true),
  userMemoryRead: integer("user_memory_read", { mode: "boolean" }).notNull().default(true),
  groupMemoryRead: integer("group_memory_read", { mode: "boolean" }).notNull().default(true),
  userMemoryWrite: integer("user_memory_write", { mode: "boolean" }).notNull().default(true),
  groupMemoryWrite: integer("group_memory_write", { mode: "boolean" }).notNull().default(true),
  search: integer("search", { mode: "boolean" }).notNull().default(true),
  repoAnalysis: integer("repo_analysis", { mode: "boolean" }).notNull().default(true),
  codeReview: integer("code_review", { mode: "boolean" }).notNull().default(true),
  thinking: text("thinking").notNull().default("standard"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});

export const personaMemoryPermissions = sqliteTable("persona_memory_permissions", {
  personaId: text("persona_id").primaryKey().references(() => personas.id),
  userScope: text("user_scope").notNull().default("normal"),
  groupScope: text("group_scope").notNull().default("normal"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});

export const personaChats = sqliteTable("persona_chats", {
  id: text("id").primaryKey(),
  personaId: text("persona_id").notNull().references(() => personas.id),
  ownerUserId: text("owner_user_id").references(() => users.id),
  groupId: text("group_id").references(() => groups.id),
  scope: text("scope").notNull(),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  status: text("status").notNull().default("active"),
  createdByUserId: text("created_by_user_id").references(() => users.id),
  ...timestamps
});

export const personaChatMessages = sqliteTable("persona_chat_messages", {
  id: text("id").primaryKey(),
  chatId: text("chat_id").notNull().references(() => personaChats.id),
  role: text("role").notNull(),
  content: text("content").notNull(),
  contextJson: text("context_json"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});

export const personaChatSummaries = sqliteTable("persona_chat_summaries", {
  id: text("id").primaryKey(),
  chatId: text("chat_id").notNull().references(() => personaChats.id).unique(),
  summary: text("summary").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});

export const activePersonaChats = sqliteTable(
  "active_persona_chats",
  {
    id: text("id").primaryKey(),
    ownerUserId: text("owner_user_id").references(() => users.id),
    groupId: text("group_id").references(() => groups.id),
    scope: text("scope").notNull(),
    personaId: text("persona_id").notNull().references(() => personas.id),
    chatId: text("chat_id").notNull().references(() => personaChats.id),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
  },
  (table) => ({
    activePointerIndex: uniqueIndex("active_persona_chats_scope_pointer_idx").on(
      table.scope,
      table.ownerUserId,
      table.groupId,
      table.personaId
    )
  })
);

export const researchReports = sqliteTable("research_reports", {
  id: text("id").primaryKey(),
  chatId: text("chat_id").references(() => personaChats.id),
  topic: text("topic").notNull(),
  kind: text("kind").notNull(),
  report: text("report").notNull(),
  status: text("status").notNull().default("complete"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});

export const researchSources = sqliteTable("research_sources", {
  id: text("id").primaryKey(),
  reportId: text("report_id").notNull().references(() => researchReports.id),
  title: text("title").notNull(),
  url: text("url").notNull(),
  snippet: text("snippet"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});

export const deepResearchRuns = sqliteTable("deep_research_runs", {
  id: text("id").primaryKey(),
  chatId: text("chat_id").references(() => personaChats.id),
  topic: text("topic").notNull(),
  status: text("status").notNull().default("complete"),
  finalReportId: text("final_report_id").references(() => researchReports.id),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});

export const deepResearchArtifacts = sqliteTable("deep_research_artifacts", {
  id: text("id").primaryKey(),
  runId: text("run_id").notNull().references(() => deepResearchRuns.id),
  stage: text("stage").notNull(),
  status: text("status").notNull(),
  content: text("content").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});

export const repoReports = sqliteTable("repo_reports", {
  id: text("id").primaryKey(),
  chatId: text("chat_id").references(() => personaChats.id),
  url: text("url").notNull(),
  kind: text("kind").notNull(),
  report: text("report").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});

export const repoFiles = sqliteTable("repo_files", {
  id: text("id").primaryKey(),
  reportId: text("report_id").notNull().references(() => repoReports.id),
  path: text("path").notNull(),
  content: text("content").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});

export const codeReviews = sqliteTable("code_reviews", {
  id: text("id").primaryKey(),
  chatId: text("chat_id").references(() => personaChats.id),
  inputKind: text("input_kind").notNull(),
  target: text("target").notNull(),
  review: text("review").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull()
});

export const appRuntimeState = sqliteTable("app_runtime_state", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  ...timestamps
});

export const schema = {
  appRuntimeState,
  auditEvents,
  contextUseEvents,
  googleAiCalls,
  activePersonaChats,
  codeReviews,
  deepResearchArtifacts,
  deepResearchRuns,
  groupMembers,
  groupProfiles,
  groups,
  memoryFacts,
  pendingActions,
  personaCapabilities,
  personaChatMessages,
  personaChatSummaries,
  personaChats,
  personaMemoryPermissions,
  personas,
  privacySettings,
  profileFacts,
  rateLimitEvents,
  repoFiles,
  repoReports,
  researchReports,
  researchSources,
  usageEvents,
  userGroupProfiles,
  userProfiles,
  users
};
