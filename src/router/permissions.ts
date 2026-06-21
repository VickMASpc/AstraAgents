import type { CommandAccessContext, CommandMetadata } from "./command.types.js";

export function getPermissionDenial(
  metadata: CommandMetadata,
  context: CommandAccessContext
): string | null {
  if (metadata.groupOnly && !context.isGroup) {
    return "This command can only be used in groups.";
  }

  if (metadata.privateOnly && context.isGroup) {
    return "This command can only be used in private chats.";
  }

  if (metadata.ownerOnly && !context.isOwner) {
    return "This command is restricted to owners.";
  }

  if (metadata.adminOnly && !context.isAdmin && !context.isOwner) {
    return "This command requires group admin privileges.";
  }

  return null;
}
