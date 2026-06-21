import type { ContextService } from "../context/context.service.js";
import type { PersonaRecord } from "./persona.types.js";

export class PersonaContextService {
  public constructor(private readonly contextService: ContextService) {}

  public buildPacket(params: {
    persona: PersonaRecord;
    actorUserId: string;
    groupId?: string;
    scope: "user" | "group";
    privacyMode: "minimal" | "normal" | "rich";
    groupAdminPolicy?: "minimal" | "normal" | "rich";
  }) {
    return this.contextService.build({
      actorUserId: params.actorUserId,
      groupId: params.groupId,
      chatScope: params.scope,
      privacyMode: params.privacyMode,
      groupAdminPolicy: params.groupAdminPolicy,
      personaCapabilities: {
        readMemoryFacts: params.persona.capabilities.userMemoryRead || params.persona.capabilities.groupMemoryRead,
        readProfileFacts: params.persona.capabilities.profileRead
      }
    });
  }
}
