import { normalizeAlias } from "../utils/text.js";
import type { RegisteredCommand } from "./command.types.js";

export class CommandRegistry {
  private readonly commands = new Map<string, RegisteredCommand>();
  private readonly aliases = new Map<string, string>();

  public register(command: RegisteredCommand): void {
    const normalizedName = normalizeAlias(command.metadata.name);
    this.commands.set(normalizedName, command);
    this.aliases.set(normalizedName, normalizedName);

    for (const alias of command.metadata.aliases) {
      this.aliases.set(normalizeAlias(alias), normalizedName);
    }
  }

  public resolve(alias: string): RegisteredCommand | undefined {
    const normalizedAlias = normalizeAlias(alias);
    const commandName = this.aliases.get(normalizedAlias);
    return commandName ? this.commands.get(commandName) : undefined;
  }

  public list(): RegisteredCommand[] {
    return [...this.commands.values()].sort((left, right) =>
      left.metadata.name.localeCompare(right.metadata.name)
    );
  }
}
