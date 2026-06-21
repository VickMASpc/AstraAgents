import { z } from "zod";

import type { ChatService } from "../chats/chat.service.js";
import type { Env } from "../config/env.js";
import type { createRepositories } from "../db/repositories/index.js";
import type { GoogleAiService } from "../google-ai/google-ai.service.js";
import type { PersonaService } from "../personas/persona.service.js";
import { AppError } from "../utils/errors.js";

type Repositories = ReturnType<typeof createRepositories>;

const planSchema = z.object({
  questions: z.array(z.string().min(1)).min(1)
});

const auditSchema = z.object({
  confidence: z.string().min(1),
  sourceQuality: z.string().min(1),
  issues: z.array(z.string()).default([])
});

export class DeepResearchService {
  public constructor(
    private readonly env: Env,
    private readonly repositories: Repositories,
    private readonly googleAi: GoogleAiService,
    private readonly personaService: PersonaService,
    private readonly chatService: ChatService
  ) {}

  public async run(params: {
    scope: "user" | "group";
    actorUserId: string;
    groupId?: string;
    topic: string;
  }) {
    const researchService = {
      ensure: () => {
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
        if (!this.env.ENABLE_GOOGLE_SEARCH) {
          throw new AppError("Global search is disabled.", "SEARCH_DISABLED");
        }
        if (!persona.capabilities.search) {
          throw new AppError("This persona does not allow search.", "PERSONA_SEARCH_DISABLED");
        }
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
            title: "Deep Research",
            createdByUserId: params.actorUserId
          });
        }
        return { persona, chat };
      }
    };
    const { chat } = researchService.ensure();
    const runId = this.repositories.research.createDeepResearchRun({
      chatId: chat.id,
      topic: params.topic,
      status: "running"
    });
    try {
      const plan = await this.googleAi.generateStructured({
        feature: "structured",
        prompt: params.topic,
        systemInstruction: "Create a structured research plan.",
        schema: planSchema
      });
      this.repositories.research.addDeepResearchArtifact({
        runId,
        stage: "plan",
        status: "complete",
        content: JSON.stringify(plan.data)
      });

      const grounded = await this.googleAi.generateWithGoogleSearch({
        feature: "search",
        prompt: `${params.topic}\nQuestions:\n${plan.data.questions.join("\n")}`,
        systemInstruction: "Research with grounded web search and cite sources."
      });
      this.repositories.research.addDeepResearchArtifact({
        runId,
        stage: "search",
        status: "complete",
        content: grounded.text
      });

      const audit = await this.googleAi.generateStructured({
        feature: "structured",
        prompt: grounded.text,
        systemInstruction: "Audit confidence and source quality.",
        schema: auditSchema
      });
      this.repositories.research.addDeepResearchArtifact({
        runId,
        stage: "audit",
        status: "complete",
        content: JSON.stringify(audit.data)
      });

      const final = await this.googleAi.generateText({
        feature: "summary",
        prompt: `Topic: ${params.topic}\nResearch:\n${grounded.text}\nAudit:\n${JSON.stringify(audit.data)}`,
        systemInstruction: "Produce a final report with uncertainty and source-quality framing."
      });
      const reportId = this.repositories.research.createReport({
        chatId: chat.id,
        topic: params.topic,
        kind: "deepresearch",
        report: final.text
      });
      this.repositories.research.addDeepResearchArtifact({
        runId,
        stage: "final",
        status: "complete",
        content: final.text
      });
      return {
        runId,
        reportId,
        report: final.text
      };
    } catch (error) {
      this.repositories.research.addDeepResearchArtifact({
        runId,
        stage: "failed",
        status: "failed",
        content: "Deep research failed safely at one stage."
      });
      throw new AppError("Deep research could not complete. A partial failure record was stored.", "DEEP_RESEARCH_FAILED");
    }
  }
}
