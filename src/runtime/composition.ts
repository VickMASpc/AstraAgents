import type { GoogleGenAI } from "@google/genai";

import { createAdminCommands } from "../admin/admin.commands.js";
import { ChatRepository } from "../chats/chat.repository.js";
import { ChatService } from "../chats/chat.service.js";
import { createChatCommands } from "../commands/chat.commands.js";
import { createContextCommands } from "../commands/context.commands.js";
import { createMemoryCommands } from "../commands/memory.commands.js";
import { createPersonaCommands } from "../commands/persona.commands.js";
import { createProfileCommands } from "../commands/profile.commands.js";
import { createRepoCommands } from "../commands/repo.commands.js";
import { createResearchCommands } from "../commands/research.commands.js";
import { createSystemCommands } from "../commands/system.commands.js";
import { createTalkCommands } from "../commands/talk.commands.js";
import type { Env } from "../config/env.js";
import { ContextExtractionService } from "../context/context.extractor.js";
import { ContextService } from "../context/context.service.js";
import type { DatabaseClient } from "../db/client.js";
import { createRepositories } from "../db/repositories/index.js";
import { GoogleAiService } from "../google-ai/google-ai.service.js";
import { RepositoryGoogleAiUsageStore } from "../google-ai/google-ai.usage.js";
import { MemoryService } from "../memory/memory.service.js";
import { AuditService } from "../observability/audit.service.js";
import type { AppLogger } from "../observability/logger.js";
import { UsageService } from "../observability/usage.service.js";
import { PersonaRepository } from "../personas/persona.repository.js";
import { PersonaRuntimeService } from "../personas/persona-runtime.service.js";
import { PersonaService } from "../personas/persona.service.js";
import { ProfileService } from "../profiles/profile.service.js";
import { CodeReviewService } from "../repo-analysis/code-review.service.js";
import { GitHubFetcher } from "../repo-analysis/github-fetcher.js";
import { RepoAnalysisStore } from "../repo-analysis/repo-analysis.repository.js";
import { RepoAnalysisService } from "../repo-analysis/repo-analysis.service.js";
import { DeepResearchService } from "../research/deep-research.service.js";
import { ResearchService } from "../research/research.service.js";
import { CommandRegistry } from "../router/command.registry.js";
import { CommandRouter } from "../router/command.router.js";
import type { RateLimitPolicy, RegisteredCommand } from "../router/command.types.js";
import { InMemoryRateLimiter } from "../router/rateLimits.js";

export interface ProductionServices {
  readonly repositories: ReturnType<typeof createRepositories>;
  readonly registry: CommandRegistry;
  readonly router: CommandRouter;
  readonly profileService: ProfileService;
  readonly googleAi: GoogleAiService;
  readonly personaService: PersonaService;
  readonly chatService: ChatService;
  readonly contextService: ContextService;
  readonly memoryService: MemoryService;
  readonly personaRuntime: PersonaRuntimeService;
  readonly researchService: ResearchService;
  readonly deepResearchService: DeepResearchService;
  readonly repoAnalysisService: RepoAnalysisService;
  readonly codeReviewService: CodeReviewService;
  readonly auditService: AuditService;
  readonly usageService: UsageService;
}

function createRateLimiter(env: Env): InMemoryRateLimiter {
  const limiter = new InMemoryRateLimiter();
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;
  const policies: RateLimitPolicy[] = [
    { key: "persona-response", maxHits: env.PERSONA_RESPONSE_RATE_LIMIT_PER_USER_PER_HOUR, windowMs: hour },
    { key: "persona-create", maxHits: env.PERSONA_CREATION_RATE_LIMIT_PER_USER_PER_DAY, windowMs: day },
    { key: "research", maxHits: env.RESEARCH_RATE_LIMIT_PER_USER_PER_HOUR, windowMs: hour },
    { key: "deep-research", maxHits: env.DEEP_RESEARCH_RATE_LIMIT_PER_USER_PER_DAY, windowMs: day },
    { key: "repo-analysis", maxHits: env.REPO_ANALYSIS_RATE_LIMIT_PER_USER_PER_DAY, windowMs: day },
    { key: "memory-write", maxHits: env.MEMORY_WRITE_RATE_LIMIT_PER_USER_PER_HOUR, windowMs: hour }
  ];
  for (const policy of policies) {
    limiter.setPolicy(policy);
  }
  return limiter;
}

function registerAll(registry: CommandRegistry, commands: readonly RegisteredCommand[]): void {
  for (const command of commands) {
    registry.register(command);
  }
}

export function createProductionServices(params: {
  readonly env: Env;
  readonly database: DatabaseClient;
  readonly logger: AppLogger;
  readonly aiClient: GoogleGenAI;
}): ProductionServices {
  const { env, database, logger, aiClient } = params;
  const repositories = createRepositories(database.db);
  const auditService = new AuditService(database.db);
  const usageService = new UsageService(database.db);
  const googleAi = new GoogleAiService({
    env,
    logger,
    client: aiClient,
    usageStore: new RepositoryGoogleAiUsageStore(repositories.googleAiCalls)
  });
  const profileService = new ProfileService(repositories);
  const memoryService = new MemoryService(repositories);
  const contextService = new ContextService(repositories);
  const chatService = new ChatService(new ChatRepository(database.db));
  const personaService = new PersonaService(
    new PersonaRepository(database.db),
    repositories.pendingActions,
    googleAi
  );
  const extractor = new ContextExtractionService(env, googleAi);
  const personaRuntime = new PersonaRuntimeService(
    personaService,
    chatService,
    googleAi,
    profileService,
    contextService,
    extractor,
    memoryService
  );
  const researchService = new ResearchService(env, repositories, googleAi, personaService, chatService);
  const deepResearchService = new DeepResearchService(env, repositories, googleAi, personaService, chatService);
  const repoStore = new RepoAnalysisStore(repositories.repoAnalysis);
  const githubFetcher = new GitHubFetcher();
  const repoAnalysisService = new RepoAnalysisService(githubFetcher, repoStore, googleAi, personaService, chatService);
  const codeReviewService = new CodeReviewService(githubFetcher, repoStore, googleAi, personaService, chatService);

  const registry = new CommandRegistry();
  const resolvePending = (token: string, status: "confirmed" | "cancelled"): string => {
    const pending = repositories.pendingActions.getByToken(token);
    if (!pending || pending.status !== "pending") {
      return "Pending action not found or already resolved.";
    }
    if (pending.expiresAt.getTime() <= Date.now()) {
      return "Pending action has expired.";
    }
    if (status === "cancelled") {
      repositories.pendingActions.updateStatus(token, status);
      return `Cancelled ${token}`;
    }
    if (pending.actionType !== "persona-draft-create") {
      return "Unsupported pending action.";
    }
    const persona = personaService.confirmDraft(pending.payloadJson);
    repositories.pendingActions.updateStatus(token, status);
    return `Created persona ${persona.name} (${persona.slug}).`;
  };

  registerAll(registry, createSystemCommands({
    registry,
    onConfirm: (token) => resolvePending(token, "confirmed"),
    onCancel: (token) => resolvePending(token, "cancelled")
  }));
  registerAll(registry, createPersonaCommands(personaService));
  registerAll(registry, createChatCommands(chatService, personaService));
  registerAll(registry, createTalkCommands(personaRuntime, personaService));
  registerAll(registry, createProfileCommands(profileService));
  registerAll(registry, createContextCommands(contextService, profileService));
  registerAll(registry, createMemoryCommands(memoryService));
  registerAll(registry, createResearchCommands(researchService, deepResearchService, chatService));
  registerAll(registry, createRepoCommands(repoAnalysisService, codeReviewService));
  registerAll(registry, createAdminCommands({ env, db: database.db, auditService, usageService }));

  const router = new CommandRouter({
    registry,
    rateLimiter: createRateLimiter(env),
    onRateLimitHit: ({ senderId, rateLimitKey }) => {
      usageService.recordRateLimitHit({
        actorUserId: senderId,
        scopeKey: rateLimitKey,
        bucketKey: new Date().toISOString().slice(0, 13)
      });
    },
    onCommandRejected: ({ senderId, reason, commandName }) => {
      auditService.record({
        actorUserId: senderId,
        action: reason,
        targetType: "command",
        targetId: commandName
      });
    }
  });

  return {
    repositories,
    registry,
    router,
    profileService,
    googleAi,
    personaService,
    chatService,
    contextService,
    memoryService,
    personaRuntime,
    researchService,
    deepResearchService,
    repoAnalysisService,
    codeReviewService,
    auditService,
    usageService
  };
}
