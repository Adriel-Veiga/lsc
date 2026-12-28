export function createRateLimiter({ windowMs, maxRequests, now = Date.now }) {
  if (!Number.isInteger(windowMs) || windowMs <= 0) {
    throw new Error('windowMs must be a positive integer');
  }
  if (!Number.isInteger(maxRequests) || maxRequests <= 0) {
    throw new Error('maxRequests must be a positive integer');
  }

  const buckets = new Map();

  function removeExpired(currentTime) {
    for (const [key, bucket] of buckets) {
      if (currentTime >= bucket.resetAt) {
        buckets.delete(key);
      }
    }
  }

  return {
    consume(key) {
      const currentTime = now();
      let bucket = buckets.get(key);

      if (!bucket || currentTime >= bucket.resetAt) {
        bucket = { count: 0, resetAt: currentTime + windowMs };
        buckets.set(key, bucket);
      }

      bucket.count += 1;

      if (buckets.size > 1000) {
        removeExpired(currentTime);
      }

      if (bucket.count > maxRequests) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - currentTime) / 1000)),
        };
      }

      return {
        allowed: true,
        remaining: maxRequests - bucket.count,
        retryAfterSeconds: 0,
      };
    },
  };
}
