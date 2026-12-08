/**
 * Shared in-memory per-IP token-bucket rate limiter for API routes.
 * (For multi-region high scale, swap backing store to Upstash Redis.)
 */

interface Bucket {
  tokens: number;
  updated: number;
}

const stores = new Map<string, Map<string, Bucket>>();

export function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "local"
  );
}

export function checkRateLimit(
  namespace: string,
  req: Request,
  maxPerMinute: number
): { allowed: boolean; retryAfterSec: number } {
  let map = stores.get(namespace);
  if (!map) {
    map = new Map<string, Bucket>();
    stores.set(namespace, map);
  }
  // Prevent unbounded memory growth under IP-spray attacks
  if (map.size > 5000) {
    const firstKey = map.keys().next().value;
    if (firstKey) map.delete(firstKey);
  }

  const ip = getClientIp(req);
  const now = Date.now();
  const bucket = map.get(ip) ?? { tokens: maxPerMinute, updated: now };
  bucket.tokens = Math.min(maxPerMinute, bucket.tokens + ((now - bucket.updated) / 60_000) * maxPerMinute);
  bucket.updated = now;

  if (bucket.tokens < 1) {
    map.set(ip, bucket);
    const retryAfterSec = Math.max(1, Math.ceil(((1 - bucket.tokens) / maxPerMinute) * 60));
    return { allowed: false, retryAfterSec };
  }

  bucket.tokens -= 1;
  map.set(ip, bucket);
  return { allowed: true, retryAfterSec: 0 };
}
