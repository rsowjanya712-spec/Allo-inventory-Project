// lib/redis.ts
import { Redis } from "@upstash/redis";

// Will be undefined if env vars aren't set — idempotency is gracefully skipped
export const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

export const IDEMPOTENCY_TTL_SECONDS = 60 * 60 * 24; // 24 hours
