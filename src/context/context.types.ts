export interface PersonaCapabilities {
  readonly readProfileFacts: boolean;
  readonly readMemoryFacts: boolean;
}

export interface ContextBuildInput {
  readonly actorUserId: string;
  readonly groupId?: string;
  readonly chatScope: "user" | "group";
  readonly privacyMode: "minimal" | "normal" | "rich";
  readonly groupAdminPolicy?: "minimal" | "normal" | "rich";
  readonly personaCapabilities: PersonaCapabilities;
}

export interface BuiltContext {
  readonly privacyMode: "minimal" | "normal" | "rich";
  readonly profileFacts: string[];
  readonly memoryFacts: string[];
}
