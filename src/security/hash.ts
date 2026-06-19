import { createHash } from "node:crypto";

const HASH_PREFIX = "jid_";

export function normalizeJid(input: string): string {
  return input.trim().toLowerCase();
}

export function hashJid(jid: string, salt: string): string {
  const normalized = normalizeJid(jid);
  const digest = createHash("sha256").update(`${salt}:${normalized}`, "utf8").digest("hex");
  return `${HASH_PREFIX}${digest}`;
}
