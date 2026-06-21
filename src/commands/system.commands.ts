import { MenuService } from "../menus/menu.service.js";
import { formatMenuPage } from "../menus/menu.presenter.js";
import type { CommandRegistry } from "../router/command.registry.js";
import type { RegisteredCommand } from "../router/command.types.js";

const HELP_TOPICS: Record<string, string> = {
  personas: "Persona commands: !persona list, !persona create, !persona create ai <goal>, !persona show <persona>, !persona config <persona>",
  chats: "Chats: !chat list, !chat current, !chat new <persona>, !chat continue <chat>, !chat show <chat>",
  memory: "Memory: !memory add <fact>, !memory list, !memory show <id>, !memory delete <id>, !memory clear",
  context: "Context: !context me, !context group, !context used, !context reset me, !context reset group",
  config: "Config: !persona config <persona> <capability> <value>, !privacy, !privacy minimal|normal|rich",
  research: "Research: !research <topic>, !deepresearch <topic>, !sources, !repo <persona> <public GitHub URL>, !review <persona> <url-or-code>",
  admin: "Admin: destructive flows should require confirmation language and admin gating in group scope."
};

export interface SystemCommandOptions {
  readonly registry: CommandRegistry;
  readonly onConfirm?: (token: string) => string;
  readonly onCancel?: (token: string) => string;
}

function extractPage(value: string | undefined): number {
  if (!value) {
    return 1;
  }

  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function createSystemCommands(options: SystemCommandOptions): RegisteredCommand[] {
  const menuService = new MenuService(options.registry);

  return [
    {
      metadata: {
        name: "menu",
        aliases: ["help-menu"],
        mode: "menu",
        description: "Show the available commands."
      },
      execute: ({ request }) => ({
        ok: true,
        code: "handled",
        reply: formatMenuPage(menuService.getPage(extractPage(request.args[0])))
      })
    },
    {
      metadata: {
        name: "help",
        aliases: ["h"],
        mode: "help",
        description: "Show command help by topic."
      },
      execute: ({ request }) => {
        const topic = request.args[0]?.toLowerCase();
        if (!topic) {
          return {
            ok: true,
            code: "handled",
            reply: `Help topics: ${Object.keys(HELP_TOPICS).join(", ")}`
          };
        }

        const reply = HELP_TOPICS[topic];
        if (!reply) {
          return {
            ok: false,
            code: "invalid_arguments",
            reply: `Unknown help topic: ${topic}`
          };
        }

        return {
          ok: true,
          code: "handled",
          reply
        };
      }
    },
    {
      metadata: {
        name: "confirm",
        aliases: [],
        mode: "system",
        description: "Confirm a pending action.",
        rateLimitKey: "confirm-action"
      },
      execute: ({ request }) => {
        const token = request.args[0];
        if (!token) {
          return {
            ok: false,
            code: "invalid_arguments",
            reply: "Usage: !confirm <token>"
          };
        }

        return {
          ok: true,
          code: "handled",
          reply: options.onConfirm?.(token) ?? `Confirmed ${token}`
        };
      }
    },
    {
      metadata: {
        name: "cancel",
        aliases: [],
        mode: "system",
        description: "Cancel a pending action.",
        rateLimitKey: "confirm-action"
      },
      execute: ({ request }) => {
        const token = request.args[0];
        if (!token) {
          return {
            ok: false,
            code: "invalid_arguments",
            reply: "Usage: !cancel <token>"
          };
        }

        return {
          ok: true,
          code: "handled",
          reply: options.onCancel?.(token) ?? `Cancelled ${token}`
        };
      }
    }
  ];
}
