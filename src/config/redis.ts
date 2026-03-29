import Redis from "ioredis";

// Create Redis client
export const redis = new Redis(process.env.REDIS_URL!, {
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false,
});

// Connection events
redis.on("connect", () => {
  console.log("✅ Redis connected");
});
redis.on("ready", () => {
  console.log("✅ Redis ready to accept commands");
});
redis.on("error", (err) => {
  console.error("❌ Redis error:", err);
});
redis.on("close", () => {
  console.log("⚠️  Redis connection closed");
});
redis.on("reconnecting", () => {
  console.log("🔄 Redis reconnecting...");
});

// Graceful shutdown
process.on("SIGINT", async () => {
  await redis.quit();
  console.log("Redis connection closed due to app termination");
});

// Helper functions
export const redisHelpers = {
  // Set with expiration
  setEx: async (key: string, value: string, seconds: number) => {
    return redis.setex(key, seconds, value);
  },

  // Get value
  get: async (key: string) => {
    return redis.get(key);
  },

  // Delete Key
  del: async (key: string) => {
    return redis.del(key);
  },

  // Check if key exists
  exists: async (key: string) => {
    return redis.exists(key);
  },
};
