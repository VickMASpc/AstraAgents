export interface PersonaCapabilities {
  readonly chatHistory: boolean;
  readonly profileRead: boolean;
  readonly userMemoryRead: boolean;
  readonly groupMemoryRead: boolean;
  readonly userMemoryWrite: boolean;
  readonly groupMemoryWrite: boolean;
  readonly search: boolean;
  readonly repoAnalysis: boolean;
  readonly codeReview: boolean;
  readonly thinking: "standard" | "deep";
}

export interface PersonaMemoryPermissions {
  readonly userScope: "minimal" | "normal" | "rich";
  readonly groupScope: "minimal" | "normal" | "rich";
}

export interface PersonaRecord {
  readonly id: string;
  readonly ownerUserId?: string | null;
  readonly groupId?: string | null;
  readonly scope: "user" | "group";
  readonly name: string;
  readonly slug: string;
  readonly description: string;
  readonly systemInstruction: string;
  readonly defaultTone: string;
  readonly status: "active" | "archived" | "deleted";
  readonly capabilities: PersonaCapabilities;
  readonly memoryPermissions: PersonaMemoryPermissions;
}

export interface PersonaDraft {
  readonly name: string;
  readonly description: string;
  readonly systemInstruction: string;
  readonly defaultTone: string;
  readonly capabilities: PersonaCapabilities;
  readonly memoryPermissions: PersonaMemoryPermissions;
  readonly examplePrompts: readonly string[];
}
