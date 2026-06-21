import { createHash } from "node:crypto";

const HASH_PREFIX = "jid_";
const RAW_JID_PATTERN = /^\d{6,20}(?::\d+)?@(?:s\.whatsapp\.net|g\.us|lid)$/i;

export function normalizeJid(input: string): string {
  return input.trim().toLowerCase();
}

export function isRawJid(input: string): boolean {
  return RAW_JID_PATTERN.test(normalizeJid(input));
}

export function hashJid(jid: string, salt: string): string {
  const normalized = normalizeJid(jid);
  const digest = createHash("sha256").update(`${salt}:${normalized}`, "utf8").digest("hex");
  return `${HASH_PREFIX}${digest}`;
}
