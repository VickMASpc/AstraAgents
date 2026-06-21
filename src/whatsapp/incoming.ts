import type { AppLogger } from "../observability/logger.js";
import { hashJid } from "../security/hash.js";
import { safeRedactValue } from "../security/redaction.js";
import { GroupMetadataCache } from "./groupMetadata.js";
import { isGroupJid, normalizeIncomingMessage } from "./normalize.js";
import type { NormalizedWhatsAppMessage, WhatsAppMessageLike } from "./types.js";

export class MessageDeduplicator {
  private readonly seen = new Set<string>();

  public has(messageId: string): boolean {
    return this.seen.has(messageId);
  }

  public mark(messageId: string): void {
    this.seen.add(messageId);
  }
}

export async function normalizeIfNewMessage(
  message: WhatsAppMessageLike,
  options: {
    readonly jidHashSalt: string;
    readonly ownerNumbers: readonly string[];
    readonly deduplicator: MessageDeduplicator;
    readonly groupMetadataCache?: GroupMetadataCache;
    readonly logger?: AppLogger;
  }
): Promise<NormalizedWhatsAppMessage | null> {
  const messageId = message.key.id;
  if (!messageId) {
    return null;
  }

  if (options.deduplicator.has(messageId)) {
    return null;
  }

  options.deduplicator.mark(messageId);

  const remoteJid = message.key.remoteJid?.trim();
  if (!remoteJid) {
    return null;
  }

  const metadata =
    isGroupJid(remoteJid) && options.groupMetadataCache
      ? await options.groupMetadataCache.get(remoteJid)
      : undefined;

  const normalized = normalizeIncomingMessage(message, {
    jidHashSalt: options.jidHashSalt,
    ownerNumbers: options.ownerNumbers,
    groupMetadata: metadata
  });

  options.logger?.debug("Normalized inbound WhatsApp message", {
    chatJidHash: normalized.chatJidHash,
    senderJidHash: normalized.senderJidHash,
    remoteJid: safeRedactValue(remoteJid),
    participantJidHash: hashJid(normalized.raw.participantJid, options.jidHashSalt)
  });

  return normalized;
}
