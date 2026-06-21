import { chunkReplyText } from "../whatsapp/send.js";
import type { ChatService } from "../chats/chat.service.js";
import type { ContextExtractionService } from "../context/context.extractor.js";
import type { ContextService } from "../context/context.service.js";
import type { GoogleAiService } from "../google-ai/google-ai.service.js";
import type { MemoryService } from "../memory/memory.service.js";
import type { ProfileService } from "../profiles/profile.service.js";
import { AppError } from "../utils/errors.js";
import type { PersonaService } from "./persona.service.js";

export class PersonaRuntimeService {
  public constructor(
    private readonly personaService: PersonaService,
    private readonly chatService: ChatService,
    private readonly googleAi: GoogleAiService,
    private readonly profileService: ProfileService,
    private readonly contextService: ContextService,
    private readonly extractor: ContextExtractionService,
    private readonly memoryService: MemoryService
  ) {}

  public async talk(params: {
    scope: "user" | "group";
    actorUserId: string;
    groupId?: string;
    personaSlug: string;
    message: string;
  }) {
    const persona = this.personaService.get(params.scope, params.personaSlug, params.actorUserId, params.groupId);
    if (!persona || persona.status === "deleted") {
      throw new AppError("Persona not found.", "PERSONA_NOT_FOUND");
    }
    if (persona.status === "archived") {
      throw new AppError("Archived persona cannot be used.", "PERSONA_ARCHIVED");
    }

    let chat = this.chatService.current(params.scope, persona.id, params.actorUserId, params.groupId);
    if (!chat) {
      chat = this.chatService.createNew({
        personaId: persona.id,
        ownerUserId: params.scope === "user" ? params.actorUserId : undefined,
        groupId: params.scope === "group" ? params.groupId : undefined,
        scope: params.scope,
        firstUserMessage: params.message,
        createdByUserId: params.actorUserId
      });
    }

    const privacyMode = this.profileService.getPrivacyMode(params.scope, params.actorUserId, params.groupId);
    const packet = this.contextService.build({
      actorUserId: params.actorUserId,
      groupId: params.groupId,
      chatScope: params.scope,
      privacyMode,
      personaCapabilities: {
        readMemoryFacts: persona.capabilities.userMemoryRead || persona.capabilities.groupMemoryRead,
        readProfileFacts: persona.capabilities.profileRead
      }
    });
    const messages = persona.capabilities.chatHistory ? this.chatService.messages(chat.id) : [];
    this.chatService.addUserMessage(chat.id, params.message, JSON.stringify(packet));

    const prompt = [
      `Persona description: ${persona.description}`,
      `Persona tone: ${persona.defaultTone}`,
      `System instruction: ${persona.systemInstruction}`,
      `Capabilities: ${JSON.stringify(persona.capabilities)}`,
      `Allowed profile facts: ${packet.profileFacts.join(" | ")}`,
      `Allowed memory facts: ${packet.memoryFacts.join(" | ")}`,
      persona.capabilities.chatHistory
        ? `Chat history: ${messages.map((message) => `${message.role}: ${message.content}`).join("\n")}`
        : "Chat history disabled.",
      `User message: ${params.message}`
    ].join("\n");

    const response =
      persona.capabilities.thinking === "deep"
        ? await this.googleAi.generateThinking({
            feature: "thinking",
            prompt,
            systemInstruction: persona.systemInstruction
          })
        : await this.googleAi.generateText({
            feature: "persona-answer",
            prompt,
            systemInstruction: persona.systemInstruction
          });

    this.chatService.addModelMessage(chat.id, response.text, JSON.stringify(packet));
    this.contextService.trackUsed({
      actorUserId: params.actorUserId,
      groupId: params.groupId,
      scope: params.scope,
      context: packet
    });

    if (persona.capabilities.userMemoryWrite || persona.capabilities.groupMemoryWrite) {
      const extracted = await this.extractor.extractCandidateFacts({
        interactionText: `${params.message}\n${response.text}`,
        privacyMode
      });
      for (const fact of extracted) {
        if (params.scope === "user" && persona.capabilities.userMemoryWrite) {
          this.memoryService.add({
            scope: "user",
            ownerUserId: params.actorUserId,
            content: fact.content,
            source: fact.source,
            sensitivity: fact.sensitivity,
            confidence: fact.confidence,
            explicit: fact.explicit
          });
        }
        if (params.scope === "group" && persona.capabilities.groupMemoryWrite) {
          this.memoryService.add({
            scope: "group",
            groupId: params.groupId,
            content: fact.content,
            source: fact.source,
            sensitivity: fact.sensitivity,
            confidence: fact.confidence,
            explicit: fact.explicit
          });
        }
      }
    }

    return {
      chat,
      responseText: response.text,
      chunks: chunkReplyText(response.text, 3500)
    };
  }

  public async reply(params: {
    scope: "user" | "group";
    actorUserId: string;
    groupId?: string;
    personaSlug: string;
    message: string;
  }) {
    const persona = this.personaService.get(params.scope, params.personaSlug, params.actorUserId, params.groupId);
    if (!persona) {
      throw new AppError("Persona not found.", "PERSONA_NOT_FOUND");
    }
    const current = this.chatService.current(params.scope, persona.id, params.actorUserId, params.groupId);
    if (!current) {
      throw new AppError("No active chat.", "NO_ACTIVE_CHAT");
    }
    return await this.talk(params);
  }
}
