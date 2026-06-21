import type { AppLogger } from "../observability/logger.js";
import type { WhatsAppGroupMetadata } from "./types.js";

export interface GroupMetadataProvider {
  groupMetadata(jid: string): Promise<WhatsAppGroupMetadata>;
}

interface CachedMetadata {
  readonly value: WhatsAppGroupMetadata;
  readonly expiresAt: number;
}

export class GroupMetadataCache {
  private readonly cache = new Map<string, CachedMetadata>();

  public constructor(
    private readonly provider: GroupMetadataProvider,
    private readonly logger?: AppLogger,
    private readonly ttlMs = 60_000
  ) {}

  public async get(jid: string, now = Date.now()): Promise<WhatsAppGroupMetadata> {
    const current = this.cache.get(jid);
    if (current && current.expiresAt > now) {
      return current.value;
    }

    const metadata = await this.provider.groupMetadata(jid);
    this.cache.set(jid, {
      value: metadata,
      expiresAt: now + this.ttlMs
    });
    this.logger?.debug("Group metadata cache refreshed");
    return metadata;
  }
}
