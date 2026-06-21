import type { PersonaDraft, PersonaRecord } from "./persona.types.js";

export function formatPersona(persona: PersonaRecord): string {
  return [
    `Persona: ${persona.name} (${persona.slug})`,
    `Status: ${persona.status}`,
    `Tone: ${persona.defaultTone}`,
    `Description: ${persona.description}`,
    `Instruction: ${persona.systemInstruction}`
  ].join("\n");
}

export function formatPersonaDraft(draft: PersonaDraft, token: string): string {
  return [
    "Draft Persona",
    "",
    `Name: ${draft.name}`,
    `Description: ${draft.description}`,
    `Tone: ${draft.defaultTone}`,
    `Capabilities: ${JSON.stringify(draft.capabilities)}`,
    `System instruction: ${draft.systemInstruction}`,
    `Example prompts: ${draft.examplePrompts.join(" | ")}`,
    "",
    `Reply: !confirm ${token}`,
    `!cancel ${token}`
  ].join("\n");
}
