import { createClient } from "redis";

const configuredRedisCacheTtlSeconds = parseInt(process.env.REDIS_CACHE_TTL_SECONDS ?? "3600", 10);

export const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
export const redisCacheTtlSeconds =
  Number.isInteger(configuredRedisCacheTtlSeconds) && configuredRedisCacheTtlSeconds > 0
    ? configuredRedisCacheTtlSeconds
    : 3600;

export const redis = createClient({ url: redisUrl });

redis.on("error", (error) => {
  console.error("Redis error:", error);
});

export async function connectRedis(): Promise<void> {
  if (!redis.isOpen) {
    await redis.connect();
  }
}
