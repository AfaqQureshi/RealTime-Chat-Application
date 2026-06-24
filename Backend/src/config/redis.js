import Redis from "ioredis";
import dotenv from "dotenv";

dotenv.config();
console.log("Redis file loaded");
const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    if (times > 3) return null;
    return Math.min(times * 200, 2000);
  },
  lazyConnect: true,
});

let isConnected = false;

redis.on("connect", () => {
  isConnected = true;
  console.log("Redis connected");
});

redis.on("error", (err) => {
  isConnected = false;
  console.log("Redis error:", err.message);
});

redis.on("close", () => {
  isConnected = false;
});

redis.connect().catch(() => {
  console.log("Redis unavailable, running without cache");
});

export const getCache = async (key) => {
  if (!isConnected) return null;
  try {
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
};

export const setCache = async (key, value, ttl = 300) => {
  if (!isConnected) return;
  try {
    await redis.set(key, JSON.stringify(value), "EX", ttl);
  } catch {
    return;
  }
};

export const delCache = async (...keys) => {
  if (!isConnected) return;
  try {
    const pipeline = redis.pipeline();
    keys.forEach((key) => pipeline.del(key));
    await pipeline.exec();
  } catch {
    return;
  }
};

export const delCachePattern = async (pattern) => {
  if (!isConnected) return;
  try {
    const keys = await redis.keys(pattern);
    if (keys.length > 0) {
      const pipeline = redis.pipeline();
      keys.forEach((key) => pipeline.del(key));
      await pipeline.exec();
    }
  } catch {
    return;
  }
};

export default redis;
