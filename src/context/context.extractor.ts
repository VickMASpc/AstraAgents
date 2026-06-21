import { z } from "zod";

import type { Env } from "../config/env.js";
import type { GoogleAiService } from "../google-ai/google-ai.service.js";

const extractedFactSchema = z.object({
  facts: z.array(
    z.object({
      content: z.string().min(1),
      source: z.string().min(1).default("ai"),
      confidence: z.number().int().min(0).max(100).default(50),
      sensitivity: z.enum(["low", "medium", "high"]).default("low"),
      explicit: z.boolean().default(false)
    })
  )
});

export class ContextExtractionService {
  public constructor(
    private readonly env: Env,
    private readonly googleAi: GoogleAiService
  ) {}

  public async extractCandidateFacts(params: {
    readonly interactionText: string;
    readonly privacyMode: "minimal" | "normal" | "rich";
  }) {
    if (!this.env.ENABLE_AI_MEMORY_EXTRACTION) {
      return [];
    }

    const response = await this.googleAi.generateStructured({
      feature: "memory-extraction",
      prompt: params.interactionText,
      systemInstruction:
        "Extract only durable user facts. Never invent facts. Prefer low sensitivity.",
      schema: extractedFactSchema
    });

    const seen = new Set<string>();
    return response.data.facts.filter((fact) => {
      const key = fact.content.trim().toLowerCase();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);

      if (params.privacyMode === "minimal" && !fact.explicit) {
        return false;
      }
      if (fact.sensitivity === "high" && !fact.explicit) {
        return false;
      }
      return true;
    });
  }
}
