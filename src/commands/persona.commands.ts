import { formatPersona, formatPersonaDraft } from "../personas/persona.presenter.js";
import type { PersonaService } from "../personas/persona.service.js";
import type { RegisteredCommand } from "../router/command.types.js";
import { AppError } from "../utils/errors.js";

export function createPersonaCommands(
  personaService: PersonaService,
  options?: {
    readonly resolvePending?: (token: string) => string | undefined;
  }
): RegisteredCommand[] {
  return [
    {
      metadata: {
        name: "persona",
        aliases: [],
        mode: "system",
        description: "Manage personas."
      },
      execute: async ({ request, senderId, chatId, isGroup, isAdmin }) => {
        const scope = isGroup ? "group" : "user";
        const action = request.args[0];

        if (action === "create" && request.args[1] === "ai") {
          if (scope === "group" && !isAdmin) {
            return { ok: false, code: "permission_denied", reply: "Group persona creation requires admin." };
          }
          const goal = request.rawArgs.replace(/^create\s+ai\s+/i, "");
          const result = await personaService.createAiDraft({
            ownerUserId: scope === "user" ? senderId : undefined,
            groupId: scope === "group" ? chatId : undefined,
            scope,
            goal,
            actorUserId: senderId
          });
          return { ok: true, code: "handled", reply: formatPersonaDraft(result.draft, result.token) };
        }

        if (action === "create") {
          if (scope === "group" && !isAdmin) {
            return { ok: false, code: "permission_denied", reply: "Group persona creation requires admin." };
          }
          const parsed = personaService.parseCompactCreate(request.rawArgs.replace(/^create\s+/i, ""));
          if (!parsed.success) {
            return {
              ok: true,
              code: "handled",
              reply: "Missing fields. Use compact format or guided flow."
            };
          }
          const persona = personaService.createManual({
            ownerUserId: scope === "user" ? senderId : undefined,
            groupId: scope === "group" ? chatId : undefined,
            scope,
            name: parsed.data.name,
            description: parsed.data.description,
            systemInstruction: parsed.data.instruction,
            defaultTone: parsed.data.tone,
            createdByUserId: senderId
          });
          return { ok: true, code: "handled", reply: formatPersona(persona) };
        }

        if (action === "list") {
          const page = Number.parseInt(request.args[1] ?? "1", 10);
          const result = personaService.list(
            scope,
            scope === "user" ? senderId : undefined,
            scope === "group" ? chatId : undefined,
            page
          );
          return {
            ok: true,
            code: "handled",
            reply: result.items.map((persona) => `${persona.slug}: ${persona.name}`).join("\n") || "No personas."
          };
        }

        if (action === "show") {
          const persona = personaService.get(
            scope,
            request.args[1] ?? "",
            scope === "user" ? senderId : undefined,
            scope === "group" ? chatId : undefined
          );
          return persona
            ? { ok: true, code: "handled", reply: formatPersona(persona) }
            : { ok: false, code: "invalid_arguments", reply: "Persona not found." };
        }

        if (action === "edit") {
          const persona = personaService.get(
            scope,
            request.args[1] ?? "",
            scope === "user" ? senderId : undefined,
            scope === "group" ? chatId : undefined
          );
          if (!persona) {
            return { ok: false, code: "invalid_arguments", reply: "Persona not found." };
          }
          try {
            const updated = personaService.edit(
              persona,
              request.args[2] as "name" | "description" | "systemInstruction" | "defaultTone",
              request.rawArgs.split(/\s+/).slice(3).join(" ")
            );
            return { ok: true, code: "handled", reply: formatPersona(updated) };
          } catch (error) {
            return { ok: false, code: "invalid_arguments", reply: (error as Error).message };
          }
        }

        if (action === "clone") {
          const persona = personaService.get(scope, request.args[1] ?? "", scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined);
          if (!persona) {
            return { ok: false, code: "invalid_arguments", reply: "Persona not found." };
          }
          const cloned = personaService.clone(persona, request.args.slice(2).join(" ") || undefined);
          return { ok: true, code: "handled", reply: formatPersona(cloned) };
        }

        if (["archive", "restore", "delete"].includes(action ?? "")) {
          const persona = personaService.get(scope, request.args[1] ?? "", scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined);
          if (!persona) {
            return { ok: false, code: "invalid_arguments", reply: "Persona not found." };
          }
          if (action === "delete") {
            return { ok: true, code: "handled", reply: `Confirmation required. Delete ${persona.slug} with !confirm delete-${persona.slug}` };
          }
          const updated =
            action === "archive"
              ? personaService.archive(persona)
              : action === "restore"
                ? personaService.restore(persona)
                : personaService.markDeleted(persona);
          return { ok: true, code: "handled", reply: formatPersona(updated) };
        }

        if (action === "config") {
          const persona = personaService.get(scope, request.args[1] ?? "", scope === "user" ? senderId : undefined, scope === "group" ? chatId : undefined);
          if (!persona) {
            return { ok: false, code: "invalid_arguments", reply: "Persona not found." };
          }
          if (!request.args[2]) {
            return { ok: true, code: "handled", reply: JSON.stringify(persona.capabilities) };
          }
          try {
            const value = request.args[3] === "true" ? true : request.args[3] === "false" ? false : request.args[3] ?? "";
            const updated = personaService.updateCapability(persona, request.args[2], value);
            return { ok: true, code: "handled", reply: JSON.stringify(updated.capabilities) };
          } catch (error) {
            const appError = error instanceof AppError ? error : new AppError((error as Error).message);
            return { ok: false, code: "invalid_arguments", reply: appError.message };
          }
        }

        return { ok: false, code: "invalid_arguments", reply: "Unsupported persona action." };
      }
    }
  ];
}
