/**
 * Redis connection helper — uses Upstash Redis (HTTP-based) or ioredis.
 * Cached singleton for Lambda warm start optimization.
 */
import Redis from 'ioredis';

let cachedRedis: Redis | null = null;

const REDIS_URL = process.env.REDIS_URL || '';

export function getRedis(): Redis {
  if (cachedRedis) return cachedRedis;

  if (!REDIS_URL) {
    throw new Error('REDIS_URL environment variable is not set');
  }

  cachedRedis = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 3,
    retryStrategy: (times) => {
      if (times > 3) return null;
      return Math.min(times * 200, 2000);
    },
    lazyConnect: true,
  });

  return cachedRedis;
}

/**
 * Rate limiting helper — sliding window algorithm.
 * Returns true if the request is allowed, false if rate limited.
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const redis = getRedis();
  const now = Math.floor(Date.now() / 1000);
  const windowKey = `ratelimit:${key}:${Math.floor(now / windowSeconds)}`;

  const current = await redis.incr(windowKey);
  if (current === 1) {
    await redis.expire(windowKey, windowSeconds);
  }

  const ttl = await redis.ttl(windowKey);
  const remaining = Math.max(0, maxRequests - current);

  return {
    allowed: current <= maxRequests,
    remaining,
    resetAt: now + ttl,
  };
}

/**
 * Idempotency check — stores and retrieves idempotent request results.
 */
export async function getIdempotentResult(key: string): Promise<string | null> {
  const redis = getRedis();
  return redis.get(`idempotent:${key}`);
}

export async function setIdempotentResult(key: string, result: string, ttlSeconds = 86400): Promise<void> {
  const redis = getRedis();
  await redis.set(`idempotent:${key}`, result, 'EX', ttlSeconds);
}

/**
 * OTP resend cooldown — prevents repeated OTP requests for the same action within a cooldown window.
 */
export async function isOtpRequestCooldownActive(key: string, ttlSeconds = 3600): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const redis = getRedis();
  const lastRequestedAt = await redis.get(`otp:cooldown:${key}`);

  if (!lastRequestedAt) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const now = Date.now();
  const lastTs = Number(lastRequestedAt);
  const elapsedSeconds = Math.floor((now - lastTs) / 1000);

  if (elapsedSeconds >= ttlSeconds) {
    await redis.del(`otp:cooldown:${key}`);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  return {
    allowed: false,
    retryAfterSeconds: Math.max(1, ttlSeconds - elapsedSeconds),
  };
}

export async function setOtpRequestCooldown(key: string, ttlSeconds = 3600): Promise<void> {
  const redis = getRedis();
  await redis.set(`otp:cooldown:${key}`, String(Date.now()), 'EX', ttlSeconds);
}

/**
 * OTP storage — stores hashed OTP with TTL and attempt tracking.
 */
export async function storeOtp(key: string, hashedOtp: string, ttlSeconds = 300): Promise<void> {
  const redis = getRedis();
  await redis.set(`otp:${key}`, hashedOtp, 'EX', ttlSeconds);
  await redis.set(`otp:${key}:attempts`, '0', 'EX', ttlSeconds);
}

export async function getOtp(key: string): Promise<string | null> {
  const redis = getRedis();
  return redis.get(`otp:${key}`);
}

export async function getOtpAttempts(key: string): Promise<number> {
  const redis = getRedis();
  const attempts = await redis.get(`otp:${key}:attempts`);
  return attempts ? parseInt(attempts, 10) : 0;
}

export async function incrementOtpAttempts(key: string): Promise<number> {
  const redis = getRedis();
  return redis.incr(`otp:${key}:attempts`);
}

export async function deleteOtp(key: string): Promise<void> {
  const redis = getRedis();
  await redis.del(`otp:${key}`);
  await redis.del(`otp:${key}:attempts`);
}

export async function setDeviceActionApproval(key: string, otpHash: string, ttlSeconds = 3600): Promise<void> {
  const redis = getRedis();
  await redis.set(`otp:approval:${key}`, otpHash, 'EX', ttlSeconds);
}

export async function getDeviceActionApproval(key: string): Promise<string | null> {
  const redis = getRedis();
  return redis.get(`otp:approval:${key}`);
}

export async function deleteDeviceActionApproval(key: string): Promise<void> {
  const redis = getRedis();
  await redis.del(`otp:approval:${key}`);
}

/**
 * JWT refresh token storage.
 */
export async function storeRefreshToken(tokenHash: string, adminId: string, ttlSeconds = 604800): Promise<void> {
  const redis = getRedis();
  await redis.set(`refresh:${tokenHash}`, adminId, 'EX', ttlSeconds);
}

export async function getRefreshToken(tokenHash: string): Promise<string | null> {
  const redis = getRedis();
  return redis.get(`refresh:${tokenHash}`);
}

export async function deleteRefreshToken(tokenHash: string): Promise<void> {
  const redis = getRedis();
  await redis.del(`refresh:${tokenHash}`);
}

/**
 * Booking availability lock — prevents double-booking during pending payment.
 */
export async function lockBookingDates(flatId: string, dateKey: string, bookingRef: string, ttlSeconds = 1800): Promise<boolean> {
  const redis = getRedis();
  const key = `bookinglock:${flatId}:${dateKey}`;
  const result = await redis.set(key, bookingRef, 'EX', ttlSeconds, 'NX');
  return result === 'OK';
}

export async function unlockBookingDates(flatId: string, dateKey: string): Promise<void> {
  const redis = getRedis();
  await redis.del(`bookinglock:${flatId}:${dateKey}`);
}

/**
 * Cache helper for hot content.
 */
export async function getCached(key: string): Promise<string | null> {
  const redis = getRedis();
  return redis.get(`cache:${key}`);
}

export async function setCache(key: string, value: string, ttlSeconds = 300): Promise<void> {
  const redis = getRedis();
  await redis.set(`cache:${key}`, value, 'EX', ttlSeconds);
}

export async function invalidateCache(pattern: string): Promise<void> {
  const redis = getRedis();
  const keys = await redis.keys(`cache:${pattern}`);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
}