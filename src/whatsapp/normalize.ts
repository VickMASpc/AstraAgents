import { hashJid } from "../security/hash.js";
import type {
  NormalizedWhatsAppMessage,
  WhatsAppGroupMetadata,
  WhatsAppMessageContent,
  WhatsAppMessageLike
} from "./types.js";

function extractPhoneNumber(jid: string): string | null {
  const match = jid.match(/^(\d{6,20})/);
  return match?.[1] ?? null;
}

function timestampToDate(input: number | { toNumber(): number } | null | undefined): Date {
  if (typeof input === "number") {
    return new Date(input * 1000);
  }

  if (input && typeof input.toNumber === "function") {
    return new Date(input.toNumber() * 1000);
  }

  return new Date();
}

export function isGroupJid(jid: string): boolean {
  return jid.endsWith("@g.us");
}

export function extractTextContent(content: WhatsAppMessageContent | null | undefined): string {
  if (!content) {
    return "";
  }

  return (
    content.conversation ??
    content.extendedTextMessage?.text ??
    content.imageMessage?.caption ??
    content.videoMessage?.caption ??
    content.documentMessage?.caption ??
    ""
  ).trim();
}

export function extractQuotedText(content: WhatsAppMessageContent | null | undefined): string | null {
  const quotedMessage = content?.extendedTextMessage?.contextInfo?.quotedMessage;
  const text = extractTextContent(quotedMessage);
  return text.length > 0 ? text : null;
}

export function hasMediaContent(content: WhatsAppMessageContent | null | undefined): boolean {
  return Boolean(
    content?.imageMessage ||
      content?.videoMessage ||
      content?.documentMessage ||
      content?.audioMessage
  );
}

export function isOwnerJid(jid: string, ownerNumbers: readonly string[]): boolean {
  const phone = extractPhoneNumber(jid);
  return phone ? ownerNumbers.includes(phone) : false;
}

export function isAdminJid(
  jid: string,
  metadata: WhatsAppGroupMetadata | null | undefined
): boolean {
  const participant = metadata?.participants?.find((entry) => entry.id === jid);
  return participant?.admin === "admin" || participant?.admin === "superadmin";
}

export function normalizeIncomingMessage(
  message: WhatsAppMessageLike,
  options: {
    readonly jidHashSalt: string;
    readonly ownerNumbers: readonly string[];
    readonly groupMetadata?: WhatsAppGroupMetadata | null;
  }
): NormalizedWhatsAppMessage {
  const remoteJid = message.key.remoteJid?.trim();
  if (!remoteJid) {
    throw new Error("Cannot normalize a message without remoteJid.");
  }

  const participantJid = message.key.participant?.trim() || remoteJid;
  const chatType = isGroupJid(remoteJid) ? "group" : "private";
  const text = extractTextContent(message.message);

  return {
    messageId: message.key.id ?? "",
    chatJidHash: hashJid(remoteJid, options.jidHashSalt),
    senderJidHash: hashJid(participantJid, options.jidHashSalt),
    chatType,
    senderPhone: extractPhoneNumber(participantJid),
    text,
    quotedText: extractQuotedText(message.message),
    hasMedia: hasMediaContent(message.message),
    isOwner: isOwnerJid(participantJid, options.ownerNumbers),
    isAdmin:
      chatType === "group" ? isAdminJid(participantJid, options.groupMetadata ?? null) : false,
    createdAt: timestampToDate(message.messageTimestamp),
    groupMetadata: options.groupMetadata ?? null,
    raw: {
      remoteJid,
      participantJid
    }
  };
}
