import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { RateLimitError } from '@/shared/errors';

/** Requests allowed per window. The default suits a signed-in user's own actions. */
export interface RateLimitBudget {
  limit: number;
  window: `${number} s`;
}

const DEFAULT_BUDGET: RateLimitBudget = { limit: 10, window: '60 s' };

const limiters = new Map<string, Ratelimit>();

function isConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
  );
}

function getRatelimit({ limit, window }: RateLimitBudget): Ratelimit {
  const key = `${limit}/${window}`;
  let limiter = limiters.get(key);
  if (!limiter) {
    limiter = new Ratelimit({
      redis: Redis.fromEnv(),
      limiter: Ratelimit.slidingWindow(limit, window),
      analytics: true,
      // Two budgets must not share counters for the same identifier.
      prefix: `ratelimit:${key}`,
    });
    limiters.set(key, limiter);
  }
  return limiter;
}

/**
 * Throttle by a stable identifier (user id for a signed-in route, client IP for a
 * public one). No-ops when Upstash is not configured so the starter runs locally
 * without Redis; wire the env vars in production to enforce limits. Throws
 * RateLimitError when the limit is hit.
 *
 * Pass a budget only where the default is wrong for the caller, for example a
 * webhook that a provider delivers in bursts.
 */
export async function checkRateLimit(
  identifier: string,
  budget: RateLimitBudget = DEFAULT_BUDGET
): Promise<void> {
  if (!isConfigured()) return;
  const { success } = await getRatelimit(budget).limit(identifier);
  if (!success) throw new RateLimitError();
}

/**
 * The caller's address for a public route. The first entry of `x-forwarded-for`
 * is the client as seen by the platform's proxy. Without the header every caller
 * shares one bucket, which fails closed instead of leaving the route unlimited.
 */
export function clientIp(headers: Headers): string {
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}
