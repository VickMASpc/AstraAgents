import { z } from "zod";

export const personaCapabilitySchema = z.object({
  chatHistory: z.boolean().default(true),
  profileRead: z.boolean().default(true),
  userMemoryRead: z.boolean().default(true),
  groupMemoryRead: z.boolean().default(true),
  userMemoryWrite: z.boolean().default(true),
  groupMemoryWrite: z.boolean().default(true),
  search: z.boolean().default(true),
  repoAnalysis: z.boolean().default(true),
  codeReview: z.boolean().default(true),
  thinking: z.enum(["standard", "deep"]).default("standard")
});

export const personaMemoryPermissionSchema = z.object({
  userScope: z.enum(["minimal", "normal", "rich"]).default("normal"),
  groupScope: z.enum(["minimal", "normal", "rich"]).default("normal")
});

export const personaDraftSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  systemInstruction: z.string().min(1),
  defaultTone: z.string().min(1),
  capabilities: personaCapabilitySchema,
  memoryPermissions: personaMemoryPermissionSchema,
  examplePrompts: z.array(z.string().min(1)).default([])
});
