import { DEFAULT_MENU_PAGE_SIZE } from "../config/constants.js";
import { paginate } from "../utils/text.js";
import type { CommandRegistry } from "../router/command.registry.js";

export interface MenuPageItem {
  readonly name: string;
  readonly aliases: readonly string[];
  readonly description: string;
}

export interface MenuPage {
  readonly page: number;
  readonly totalPages: number;
  readonly items: readonly MenuPageItem[];
}

export class MenuService {
  public constructor(private readonly registry: CommandRegistry) {}

  public getPage(page: number, pageSize = DEFAULT_MENU_PAGE_SIZE): MenuPage {
    const items = this.registry.list().map((command) => ({
      name: command.metadata.name,
      aliases: command.metadata.aliases,
      description: command.metadata.description
    }));
    const window = paginate(items, page, pageSize);

    return {
      page: window.page,
      totalPages: window.totalPages,
      items: window.items
    };
  }
}
