import {
  DEFAULT_RATE_LIMIT_MAX,
  DEFAULT_RATE_LIMIT_WINDOW_MS
} from "../config/constants.js";
import type { RateLimitPolicy } from "./command.types.js";

interface RateLimitState {
  hits: number;
  resetAt: number;
}

export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterMs: number;
}

export class InMemoryRateLimiter {
  private readonly states = new Map<string, RateLimitState>();

  public constructor(private readonly policies = new Map<string, RateLimitPolicy>()) {}

  public setPolicy(policy: RateLimitPolicy): void {
    this.policies.set(policy.key, policy);
  }

  public consume(rateLimitKey: string, subjectKey: string, now = Date.now()): RateLimitDecision {
    const policy = this.policies.get(rateLimitKey) ?? {
      key: rateLimitKey,
      windowMs: DEFAULT_RATE_LIMIT_WINDOW_MS,
      maxHits: DEFAULT_RATE_LIMIT_MAX
    };
    const stateKey = `${rateLimitKey}:${subjectKey}`;
    const current = this.states.get(stateKey);

    if (!current || now >= current.resetAt) {
      this.states.set(stateKey, {
        hits: 1,
        resetAt: now + policy.windowMs
      });
      return {
        allowed: true,
        remaining: Math.max(0, policy.maxHits - 1),
        retryAfterMs: 0
      };
    }

    if (current.hits >= policy.maxHits) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs: current.resetAt - now
      };
    }

    current.hits += 1;
    this.states.set(stateKey, current);
    return {
      allowed: true,
      remaining: Math.max(0, policy.maxHits - current.hits),
      retryAfterMs: 0
    };
  }
}
