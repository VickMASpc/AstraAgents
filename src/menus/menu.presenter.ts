import type { MenuPage } from "./menu.service.js";

export function formatMenuPage(menuPage: MenuPage): string {
  const lines = menuPage.items.map((item) => {
    const aliases = item.aliases.length > 0 ? ` (${item.aliases.join(", ")})` : "";
    return `• ${item.name}${aliases}: ${item.description}`;
  });

  return [
    "AstraAgents Menu",
    `Menu ${menuPage.page}/${menuPage.totalPages}`,
    ...lines,
    "",
    "Examples:",
    "!persona create",
    "!chat current",
    "!talk <persona> <message>",
    "!research <topic>",
    "Type !help <section> for details."
  ].join("\n");
}
