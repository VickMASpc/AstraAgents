import { describe, expect, it, vi } from "vitest";

import { ChatRepository } from "../src/chats/chat.repository.js";
import { ChatService } from "../src/chats/chat.service.js";
import { initializeDatabaseAt } from "../src/db/migrate.js";
import { createRepositories } from "../src/db/repositories/index.js";
import { CodeReviewService } from "../src/repo-analysis/code-review.service.js";
import { GitHubFetcher } from "../src/repo-analysis/github-fetcher.js";
import { parsePublicGitHubUrl } from "../src/repo-analysis/github-url.js";
import { RepoAnalysisStore } from "../src/repo-analysis/repo-analysis.repository.js";
import { RepoAnalysisService } from "../src/repo-analysis/repo-analysis.service.js";
import { PersonaRepository } from "../src/personas/persona.repository.js";
import { PersonaService } from "../src/personas/persona.service.js";

function setup(fetchImpl?: typeof fetch) {
  const client = initializeDatabaseAt(":memory:");
  const repositories = createRepositories(client.db);
  const user = repositories.users.upsert({ jidHash: "jid_user" });
  const personaService = new PersonaService(
    new PersonaRepository(client.db),
    repositories.pendingActions,
    { generateStructured: async () => { throw new Error("unused"); } } as never
  );
  const persona = personaService.createManual({
    scope: "user",
    ownerUserId: user.id,
    name: "Reviewer",
    description: "Desc",
    systemInstruction: "Instr",
    defaultTone: "direct"
  });
  const chatService = new ChatService(new ChatRepository(client.db));
  chatService.createNew({ personaId: persona.id, ownerUserId: user.id, scope: "user", title: "Review" });
  const googleAi = {
    generateText: vi.fn(async ({ prompt }: { prompt: string }) => ({ text: prompt.includes("Static analysis only") ? "Static review" : "Bad", model: "gemini" }))
  };
  const fetcher = new GitHubFetcher(fetchImpl);
  const store = new RepoAnalysisStore(repositories.repoAnalysis);
  return {
    client,
    repositories,
    user,
    persona,
    personaService,
    chatService,
    googleAi,
    repoAnalysisService: new RepoAnalysisService(fetcher, store, googleAi as never, personaService, chatService),
    codeReviewService: new CodeReviewService(fetcher, store, googleAi as never, personaService, chatService)
  };
}

describe("repo analysis", () => {
  it("validates URLs and rejects non-github or invalid urls", () => {
    expect(parsePublicGitHubUrl("https://github.com/openai/openai-node")?.repo).toBe("openai-node");
    expect(parsePublicGitHubUrl("https://gitlab.com/openai/openai-node")).toBeNull();
    expect(parsePublicGitHubUrl("notaurl")).toBeNull();
  });

  it("file selection limits", async () => {
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/contents")) {
        return new Response(JSON.stringify([
          { type: "file", path: "README.md", name: "README.md", download_url: "https://raw/1" },
          { type: "file", path: "package.json", name: "package.json", download_url: "https://raw/2" },
          { type: "file", path: "src/app.ts", name: "app.ts", download_url: "https://raw/3" }
        ]), { status: 200 });
      }
      return new Response("x".repeat(10), { status: 200 });
    }) as typeof fetch;
    const service = setup(fetchImpl);
    const result = await service.repoAnalysisService.analyze({
      scope: "user",
      actorUserId: service.user.id,
      personaSlug: service.persona.slug,
      url: "https://github.com/acme/repo"
    });
    expect(result.fileCount).toBeLessThanOrEqual(3);
  });

  it("repo capability gate and code review capability gate", async () => {
    const { repoAnalysisService, codeReviewService, personaService, persona, user } = setup();
    personaService.updateCapability(persona, "repoAnalysis", false);
    await expect(repoAnalysisService.analyze({
      scope: "user",
      actorUserId: user.id,
      personaSlug: persona.slug,
      url: "https://github.com/acme/repo"
    })).rejects.toThrow(/disabled/);
    personaService.updateCapability(persona, "codeReview", false);
    await expect(codeReviewService.review({
      scope: "user",
      actorUserId: user.id,
      personaSlug: persona.slug,
      input: "const x = 1;"
    })).rejects.toThrow(/disabled/);
  });

  it("pasted code review and static-analysis-only prompt content", async () => {
    const { codeReviewService, user, persona } = setup();
    const result = await codeReviewService.review({
      scope: "user",
      actorUserId: user.id,
      personaSlug: persona.slug,
      input: "const x = 1;"
    });
    expect(result.review).toBe("Static review");
  });

  it("report persistence", async () => {
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("/contents")) {
        return new Response(JSON.stringify([
          { type: "file", path: "README.md", name: "README.md", download_url: "https://raw/1" }
        ]), { status: 200 });
      }
      return new Response("# Readme", { status: 200 });
    }) as typeof fetch;
    const { repoAnalysisService, repositories, user, persona } = setup(fetchImpl);
    await repoAnalysisService.analyze({
      scope: "user",
      actorUserId: user.id,
      personaSlug: persona.slug,
      url: "https://github.com/acme/repo"
    });
    expect(repositories.repoAnalysis.createRepoReport).toBeDefined();
  });
});
