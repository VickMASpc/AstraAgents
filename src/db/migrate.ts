import { loadEnv } from "../config/env.js";
import { createDatabaseClient, type DatabaseClient } from "./client.js";

const MIGRATION_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    jid_hash TEXT NOT NULL UNIQUE,
    display_name TEXT,
    is_owner INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS groups (
    id TEXT PRIMARY KEY,
    jid_hash TEXT NOT NULL UNIQUE,
    subject TEXT,
    is_archived INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS group_members (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member',
    is_active INTEGER NOT NULL DEFAULT 1,
    joined_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (group_id) REFERENCES groups(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    UNIQUE (group_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS privacy_settings (
    id TEXT PRIMARY KEY,
    scope_type TEXT NOT NULL,
    owner_user_id TEXT,
    group_id TEXT,
    setting_key TEXT NOT NULL,
    setting_value TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id)
  );

  CREATE TABLE IF NOT EXISTS usage_events (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT,
    group_id TEXT,
    event_type TEXT NOT NULL,
    units INTEGER NOT NULL DEFAULT 1,
    metadata_json TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (actor_user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id)
  );

  CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT,
    group_id TEXT,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT,
    detail_json TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (actor_user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id)
  );

  CREATE TABLE IF NOT EXISTS rate_limit_events (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT,
    scope_key TEXT NOT NULL,
    bucket_key TEXT NOT NULL,
    hits INTEGER NOT NULL DEFAULT 1,
    window_started_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (actor_user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS google_ai_calls (
    id TEXT PRIMARY KEY,
    feature TEXT NOT NULL,
    request_kind TEXT NOT NULL,
    model TEXT NOT NULL,
    tools_requested_json TEXT NOT NULL DEFAULT '[]',
    tools_used_json TEXT NOT NULL DEFAULT '[]',
    finish_reason TEXT,
    blocked INTEGER NOT NULL DEFAULT 0,
    latency_ms INTEGER NOT NULL DEFAULT 0,
    prompt_token_count INTEGER,
    candidate_token_count INTEGER,
    thought_token_count INTEGER,
    tool_use_prompt_token_count INTEGER,
    total_token_count INTEGER,
    prompt_chars INTEGER NOT NULL DEFAULT 0,
    response_chars INTEGER NOT NULL DEFAULT 0,
    success INTEGER NOT NULL DEFAULT 1,
    user_hash TEXT,
    group_hash TEXT,
    error_code TEXT,
    metadata_json TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pending_actions (
    id TEXT PRIMARY KEY,
    token TEXT NOT NULL UNIQUE,
    action_type TEXT NOT NULL,
    actor_user_id TEXT,
    group_id TEXT,
    payload_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    expires_at INTEGER NOT NULL,
    resolved_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (actor_user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id)
  );

  CREATE TABLE IF NOT EXISTS user_profiles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    privacy_mode TEXT NOT NULL DEFAULT 'normal',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS group_profiles (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL UNIQUE,
    privacy_mode TEXT NOT NULL DEFAULT 'normal',
    admin_policy TEXT NOT NULL DEFAULT 'rich',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (group_id) REFERENCES groups(id)
  );

  CREATE TABLE IF NOT EXISTS user_group_profiles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    group_id TEXT NOT NULL,
    privacy_mode TEXT NOT NULL DEFAULT 'normal',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE (user_id, group_id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id)
  );

  CREATE TABLE IF NOT EXISTS profile_facts (
    id TEXT PRIMARY KEY,
    owner_scope TEXT NOT NULL,
    owner_user_id TEXT,
    group_id TEXT,
    user_group_profile_id TEXT,
    fact TEXT NOT NULL,
    source TEXT NOT NULL,
    confidence INTEGER NOT NULL DEFAULT 50,
    sensitivity TEXT NOT NULL DEFAULT 'low',
    reason TEXT,
    explicit INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id),
    FOREIGN KEY (user_group_profile_id) REFERENCES user_group_profiles(id)
  );

  CREATE TABLE IF NOT EXISTS memory_facts (
    id TEXT PRIMARY KEY,
    scope TEXT NOT NULL,
    owner_user_id TEXT,
    group_id TEXT,
    content TEXT NOT NULL,
    source TEXT NOT NULL,
    confidence INTEGER NOT NULL DEFAULT 50,
    sensitivity TEXT NOT NULL DEFAULT 'low',
    explicit INTEGER NOT NULL DEFAULT 1,
    reviewed_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id)
  );

  CREATE TABLE IF NOT EXISTS context_use_events (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT,
    group_id TEXT,
    scope TEXT NOT NULL,
    used_context_json TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (actor_user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id)
  );

  CREATE TABLE IF NOT EXISTS personas (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT,
    group_id TEXT,
    scope TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT NOT NULL,
    system_instruction TEXT NOT NULL,
    default_tone TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    created_by_user_id TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id),
    FOREIGN KEY (created_by_user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS persona_capabilities (
    persona_id TEXT PRIMARY KEY,
    chat_history INTEGER NOT NULL DEFAULT 1,
    profile_read INTEGER NOT NULL DEFAULT 1,
    user_memory_read INTEGER NOT NULL DEFAULT 1,
    group_memory_read INTEGER NOT NULL DEFAULT 1,
    user_memory_write INTEGER NOT NULL DEFAULT 1,
    group_memory_write INTEGER NOT NULL DEFAULT 1,
    search INTEGER NOT NULL DEFAULT 1,
    repo_analysis INTEGER NOT NULL DEFAULT 1,
    code_review INTEGER NOT NULL DEFAULT 1,
    thinking TEXT NOT NULL DEFAULT 'standard',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (persona_id) REFERENCES personas(id)
  );

  CREATE TABLE IF NOT EXISTS persona_memory_permissions (
    persona_id TEXT PRIMARY KEY,
    user_scope TEXT NOT NULL DEFAULT 'normal',
    group_scope TEXT NOT NULL DEFAULT 'normal',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (persona_id) REFERENCES personas(id)
  );

  CREATE TABLE IF NOT EXISTS persona_chats (
    id TEXT PRIMARY KEY,
    persona_id TEXT NOT NULL,
    owner_user_id TEXT,
    group_id TEXT,
    scope TEXT NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    created_by_user_id TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (persona_id) REFERENCES personas(id),
    FOREIGN KEY (owner_user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id),
    FOREIGN KEY (created_by_user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS persona_chat_messages (
    id TEXT PRIMARY KEY,
    chat_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    context_json TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (chat_id) REFERENCES persona_chats(id)
  );

  CREATE TABLE IF NOT EXISTS persona_chat_summaries (
    id TEXT PRIMARY KEY,
    chat_id TEXT NOT NULL UNIQUE,
    summary TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (chat_id) REFERENCES persona_chats(id)
  );

  CREATE TABLE IF NOT EXISTS active_persona_chats (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT,
    group_id TEXT,
    scope TEXT NOT NULL,
    persona_id TEXT NOT NULL,
    chat_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id),
    FOREIGN KEY (group_id) REFERENCES groups(id),
    FOREIGN KEY (persona_id) REFERENCES personas(id),
    FOREIGN KEY (chat_id) REFERENCES persona_chats(id)
  );

  CREATE TABLE IF NOT EXISTS research_reports (
    id TEXT PRIMARY KEY,
    chat_id TEXT,
    topic TEXT NOT NULL,
    kind TEXT NOT NULL,
    report TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'complete',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (chat_id) REFERENCES persona_chats(id)
  );

  CREATE TABLE IF NOT EXISTS research_sources (
    id TEXT PRIMARY KEY,
    report_id TEXT NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    snippet TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (report_id) REFERENCES research_reports(id)
  );

  CREATE TABLE IF NOT EXISTS deep_research_runs (
    id TEXT PRIMARY KEY,
    chat_id TEXT,
    topic TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'complete',
    final_report_id TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (chat_id) REFERENCES persona_chats(id),
    FOREIGN KEY (final_report_id) REFERENCES research_reports(id)
  );

  CREATE TABLE IF NOT EXISTS deep_research_artifacts (
    id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL,
    stage TEXT NOT NULL,
    status TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (run_id) REFERENCES deep_research_runs(id)
  );

  CREATE TABLE IF NOT EXISTS repo_reports (
    id TEXT PRIMARY KEY,
    chat_id TEXT,
    url TEXT NOT NULL,
    kind TEXT NOT NULL,
    report TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (chat_id) REFERENCES persona_chats(id)
  );

  CREATE TABLE IF NOT EXISTS repo_files (
    id TEXT PRIMARY KEY,
    report_id TEXT NOT NULL,
    path TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (report_id) REFERENCES repo_reports(id)
  );

  CREATE TABLE IF NOT EXISTS code_reviews (
    id TEXT PRIMARY KEY,
    chat_id TEXT,
    input_kind TEXT NOT NULL,
    target TEXT NOT NULL,
    review TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (chat_id) REFERENCES persona_chats(id)
  );

  CREATE TABLE IF NOT EXISTS app_runtime_state (
    id TEXT PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    value TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_audit_events_created_at ON audit_events(created_at);
  CREATE INDEX IF NOT EXISTS idx_rate_limit_events_scope_bucket ON rate_limit_events(scope_key, bucket_key);
  CREATE INDEX IF NOT EXISTS idx_pending_actions_token ON pending_actions(token);
  CREATE INDEX IF NOT EXISTS idx_context_use_events_actor ON context_use_events(actor_user_id, group_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_personas_scope_owner_group_slug ON personas(scope, owner_user_id, group_id, slug);
  CREATE INDEX IF NOT EXISTS idx_persona_chats_persona_scope ON persona_chats(persona_id, scope, owner_user_id, group_id, updated_at);
  CREATE INDEX IF NOT EXISTS idx_persona_chat_messages_chat_created ON persona_chat_messages(chat_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_research_reports_chat_created ON research_reports(chat_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_research_sources_report ON research_sources(report_id);
  CREATE INDEX IF NOT EXISTS idx_repo_reports_chat_created ON repo_reports(chat_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_code_reviews_chat_created ON code_reviews(chat_id, created_at);
`;

export function initializeDatabase(client: DatabaseClient): void {
  client.sqlite.exec(MIGRATION_SQL);
}

export function initializeDatabaseAt(databaseUrl: string): DatabaseClient {
  const client = createDatabaseClient(databaseUrl);
  initializeDatabase(client);
  return client;
}

if (import.meta.url === new URL(process.argv[1] ?? "", "file://").href) {
  const env = loadEnv();
  const client = initializeDatabaseAt(env.DATABASE_URL);
  client.close();
}
