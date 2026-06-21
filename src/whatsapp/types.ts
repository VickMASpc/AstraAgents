export interface WhatsAppParticipant {
  readonly id: string;
  readonly admin?: "admin" | "superadmin" | null;
}

export interface WhatsAppGroupMetadata {
  readonly id: string;
  readonly subject?: string;
  readonly participants?: readonly WhatsAppParticipant[];
}

export interface WhatsAppMessageKeyLike {
  readonly id?: string | null;
  readonly remoteJid?: string | null;
  readonly participant?: string | null;
  readonly fromMe?: boolean | null;
}

export interface WhatsAppConversationContent {
  readonly conversation?: string;
  readonly extendedTextMessage?: {
    readonly text?: string;
    readonly contextInfo?: {
      readonly quotedMessage?: WhatsAppMessageContent;
    };
  };
  readonly imageMessage?: {
    readonly caption?: string;
  };
  readonly videoMessage?: {
    readonly caption?: string;
  };
  readonly documentMessage?: {
    readonly caption?: string;
    readonly fileName?: string;
  };
  readonly audioMessage?: Record<string, unknown>;
}

export type WhatsAppMessageContent = WhatsAppConversationContent;

export interface WhatsAppMessageLike {
  readonly key: WhatsAppMessageKeyLike;
  readonly pushName?: string | null;
  readonly messageTimestamp?: number | LongLike | null;
  readonly message?: WhatsAppMessageContent | null;
}

export interface LongLike {
  toNumber(): number;
}

export interface NormalizedWhatsAppMessage {
  readonly messageId: string;
  readonly chatJidHash: string;
  readonly senderJidHash: string;
  readonly chatType: "private" | "group";
  readonly senderPhone: string | null;
  readonly text: string;
  readonly quotedText: string | null;
  readonly hasMedia: boolean;
  readonly isOwner: boolean;
  readonly isAdmin: boolean;
  readonly createdAt: Date;
  readonly groupMetadata?: WhatsAppGroupMetadata | null;
  readonly raw: {
    readonly remoteJid: string;
    readonly participantJid: string;
  };
}

export interface SendMessageLike {
  sendMessage(
    jid: string,
    content: { text: string },
    options?: { quoted?: unknown }
  ): Promise<unknown>;
}
