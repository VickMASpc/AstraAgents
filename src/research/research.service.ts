import { z } from "zod";

import type { Env } from "../config/env.js";
import type { ChatService } from "../chats/chat.service.js";
import type { GoogleAiService } from "../google-ai/google-ai.service.js";
import type { PersonaService } from "../personas/persona.service.js";
import { AppError } from "../utils/errors.js";
import type { createRepositories } from "../db/repositories/index.js";
import type { ResearchResult } from "./research.types.js";

type Repositories = ReturnType<typeof createRepositories>;

const researchSchema = z.object({
  report: z.string().min(1),
  sources: z.array(
    z.object({
      title: z.string().min(1),
      url: z.string().url(),
      snippet: z.string().optional().nullable()
    })
  )
});

export class ResearchService {
  public constructor(
    private readonly env: Env,
    private readonly repositories: Repositories,
    private readonly googleAi: GoogleAiService,
    private readonly personaService: PersonaService,
    private readonly chatService: ChatService
  ) {}

  public ensureResearchContext(params: {
    scope: "user" | "group";
    actorUserId: string;
    groupId?: string;
  }) {
    let personas = this.personaService.list(
      params.scope,
      params.scope === "user" ? params.actorUserId : undefined,
      params.scope === "group" ? params.groupId : undefined,
      1,
      1
    ).items;
    if (personas.length === 0) {
      const persona = this.personaService.createManual({
        scope: params.scope,
        ownerUserId: params.scope === "user" ? params.actorUserId : undefined,
        groupId: params.scope === "group" ? params.groupId : undefined,
        name: "Research Assistant",
        description: "Handles research and source-backed answers.",
        systemInstruction: "Answer with concise evidence-backed summaries.",
        defaultTone: "direct",
        createdByUserId: params.actorUserId
      });
      personas = [persona];
    }
    const persona = personas[0]!;
    let chat = this.chatService.current(
      params.scope,
      persona.id,
      params.scope === "user" ? params.actorUserId : undefined,
      params.scope === "group" ? params.groupId : undefined
    );
    if (!chat) {
      chat = this.chatService.createNew({
        personaId: persona.id,
        ownerUserId: params.scope === "user" ? params.actorUserId : undefined,
        groupId: params.scope === "group" ? params.groupId : undefined,
        scope: params.scope,
        title: "Research",
        createdByUserId: params.actorUserId
      });
    }
    return { persona, chat };
  }

  public async research(params: {
    scope: "user" | "group";
    actorUserId: string;
    groupId?: string;
    topic: string;
  }): Promise<ResearchResult> {
    const { persona, chat } = this.ensureResearchContext(params);
    if (!this.env.ENABLE_GOOGLE_SEARCH) {
      throw new AppError("Global search is disabled.", "SEARCH_DISABLED");
    }
    if (!persona.capabilities.search) {
      throw new AppError("This persona does not allow search.", "PERSONA_SEARCH_DISABLED");
    }
    const result = await this.googleAi.generateStructured({
      feature: "structured",
      prompt: params.topic,
      systemInstruction: "Research the topic. Return a concise report and sources only from tool-grounded results.",
      schema: researchSchema
    });
    const reportId = this.repositories.research.createReport({
      chatId: chat.id,
      topic: params.topic,
      kind: "research",
      report: result.data.report
    });
    for (const source of result.data.sources) {
      this.repositories.research.addSource({
        reportId,
        title: source.title,
        url: source.url,
        snippet: source.snippet ?? null
      });
    }
    return {
      report: result.data.report,
      sources: result.data.sources,
      reportId
    };
  }

  public latestSources(chatId: string) {
    return this.repositories.research.latestSourcesByChat(chatId);
  }
}
