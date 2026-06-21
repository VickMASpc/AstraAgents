import { chunkText } from "../utils/text.js";
import type { SendMessageLike } from "./types.js";

export function chunkReplyText(text: string, maxChunkSize: number): string[] {
  return chunkText(text, maxChunkSize).filter((chunk, index, chunks) => chunk.length > 0 || chunks.length === 1);
}

export async function sendChunkedReply(
  socket: SendMessageLike,
  jid: string,
  text: string,
  options?: {
    readonly quoted?: unknown;
    readonly maxChunkSize?: number;
  }
): Promise<void> {
  const chunks = chunkReplyText(text, options?.maxChunkSize ?? text.length);

  for (const chunk of chunks) {
    await socket.sendMessage(jid, { text: chunk }, options?.quoted ? { quoted: options.quoted } : undefined);
  }
}
