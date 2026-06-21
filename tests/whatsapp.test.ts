import { describe, expect, it, vi } from "vitest";

import { MessageDeduplicator, normalizeIfNewMessage } from "../src/whatsapp/incoming.js";
import {
  extractQuotedText,
  hasMediaContent,
  isAdminJid,
  isOwnerJid,
  normalizeIncomingMessage
} from "../src/whatsapp/normalize.js";
import { sendChunkedReply } from "../src/whatsapp/send.js";

describe("whatsapp normalization", () => {
  const salt = "salt";

  it("normalizes private messages", () => {
    const normalized = normalizeIncomingMessage(
      {
        key: {
          id: "msg-1",
          remoteJid: "5511999999999@s.whatsapp.net"
        },
        messageTimestamp: 1_700_000_000,
        message: {
          conversation: "hello"
        }
      },
      {
        jidHashSalt: salt,
        ownerNumbers: ["5511999999999"]
      }
    );

    expect(normalized.chatType).toBe("private");
    expect(normalized.text).toBe("hello");
    expect(normalized.isOwner).toBe(true);
  });

  it("normalizes group messages", () => {
    const normalized = normalizeIncomingMessage(
      {
        key: {
          id: "msg-2",
          remoteJid: "12345@g.us",
          participant: "5511888888888@s.whatsapp.net"
        },
        message: {
          extendedTextMessage: {
            text: "group hello"
          }
        }
      },
      {
        jidHashSalt: salt,
        ownerNumbers: [],
        groupMetadata: {
          id: "12345@g.us",
          participants: [
            {
              id: "5511888888888@s.whatsapp.net",
              admin: "admin"
            }
          ]
        }
      }
    );

    expect(normalized.chatType).toBe("group");
    expect(normalized.isAdmin).toBe(true);
    expect(normalized.senderPhone).toBe("5511888888888");
  });

  it("extracts quoted text", () => {
    expect(
      extractQuotedText({
        extendedTextMessage: {
          text: "reply",
          contextInfo: {
            quotedMessage: {
              conversation: "quoted"
            }
          }
        }
      })
    ).toBe("quoted");
  });

  it("detects media messages", () => {
    expect(hasMediaContent({ imageMessage: { caption: "image" } })).toBe(true);
  });

  it("detects owners and admins", () => {
    expect(isOwnerJid("5511999999999@s.whatsapp.net", ["5511999999999"])).toBe(true);
    expect(
      isAdminJid("5511888888888@s.whatsapp.net", {
        id: "12345@g.us",
        participants: [{ id: "5511888888888@s.whatsapp.net", admin: "superadmin" }]
      })
    ).toBe(true);
  });

  it("deduplicates messages", async () => {
    const deduplicator = new MessageDeduplicator();
    const message = {
      key: {
        id: "dup-1",
        remoteJid: "5511999999999@s.whatsapp.net"
      },
      message: {
        conversation: "hello"
      }
    };

    expect(
      await normalizeIfNewMessage(message, {
        jidHashSalt: salt,
        ownerNumbers: [],
        deduplicator
      })
    ).not.toBeNull();

    expect(
      await normalizeIfNewMessage(message, {
        jidHashSalt: salt,
        ownerNumbers: [],
        deduplicator
      })
    ).toBeNull();
  });

  it("chunks outbound sends", async () => {
    const sendMessage = vi.fn<
      (jid: string, content: { text: string }, options?: { quoted?: unknown }) => Promise<void>
    >(async () => undefined);
    await sendChunkedReply(
      {
        sendMessage
      },
      "5511999999999@s.whatsapp.net",
      "abcdefgh",
      {
        maxChunkSize: 3
      }
    );

    expect(sendMessage).toHaveBeenCalledTimes(3);
    const calls = sendMessage.mock.calls;
    expect(calls[0]?.[1]).toEqual({ text: "abc" });
    expect(calls[2]?.[1]).toEqual({ text: "gh" });
  });
});
