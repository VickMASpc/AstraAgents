import type { Env } from "../config/env.js";
import type { createRepositories } from "../db/repositories/index.js";
import type { AppLogger } from "../observability/logger.js";
import type { ProfileService } from "../profiles/profile.service.js";
import type { CommandRouter } from "../router/command.router.js";
import { safeRedactValue } from "../security/redaction.js";
import { normalizeIfNewMessage, type MessageDeduplicator } from "./incoming.js";
import { sendChunkedReply } from "./send.js";
import type { GroupMetadataCache } from "./groupMetadata.js";
import type { SendMessageLike, WhatsAppMessageLike } from "./types.js";

type Repositories = ReturnType<typeof createRepositories>;

export interface WhatsAppMessageRouteDependencies {
  readonly env: Env;
  readonly logger: AppLogger;
  readonly repositories: Repositories;
  readonly profileService: ProfileService;
  readonly router: CommandRouter;
  readonly socket: SendMessageLike;
  readonly deduplicator: MessageDeduplicator;
  readonly groupMetadataCache?: GroupMetadataCache;
}

export function createWhatsAppMessageHandler(dependencies: WhatsAppMessageRouteDependencies) {
  return async (message: WhatsAppMessageLike): Promise<void> => {
    const remoteJid = message.key.remoteJid?.trim();
    if (message.key.fromMe || !remoteJid || remoteJid === "status@broadcast") {
      return;
    }

    try {
      const normalized = await normalizeIfNewMessage(message, {
        jidHashSalt: dependencies.env.JID_HASH_SALT,
        ownerNumbers: dependencies.env.OWNER_NUMBERS,
        deduplicator: dependencies.deduplicator,
        groupMetadataCache: dependencies.groupMetadataCache,
        logger: dependencies.logger
      });
      if (!normalized || normalized.text.trim().length === 0) {
        return;
      }

      const user = dependencies.repositories.users.upsert({
        jidHash: normalized.senderJidHash,
        displayName: message.pushName,
        isOwner: normalized.isOwner
      });
      const group = normalized.chatType === "group"
        ? dependencies.repositories.groups.upsert({
            jidHash: normalized.chatJidHash,
            subject: normalized.groupMetadata?.subject ?? null
          })
        : undefined;

      if (group && normalized.groupMetadata) {
        dependencies.repositories.groupMembers.upsert({
          groupId: group.id,
          userId: user.id,
          role: normalized.isAdmin ? "admin" : "member",
          isActive: true,
          joinedAt: normalized.createdAt
        });
      }

      dependencies.profileService.ensureProfiles(user.id, group?.id);

      if (!normalized.text.trim().startsWith(dependencies.env.BOT_PREFIX)) {
        return;
      }

      const result = await dependencies.router.route(normalized.text, dependencies.env.BOT_PREFIX, {
        senderId: user.id,
        chatId: group?.id ?? user.id,
        isGroup: normalized.chatType === "group",
        isAdmin: normalized.isAdmin,
        isOwner: normalized.isOwner,
        quotedText: normalized.quotedText
      });

      if (result.reply) {
        await sendChunkedReply(dependencies.socket, remoteJid, result.reply, {
          quoted: message,
          maxChunkSize: dependencies.env.AI_REPLY_CHUNK_SIZE
        });
      }
    } catch (error) {
      dependencies.logger.error("Failed to route inbound WhatsApp message", {
        err: error,
        messageId: safeRedactValue(message.key.id ?? "unknown"),
        remoteJid: safeRedactValue(remoteJid)
      });
    }
  };
}
