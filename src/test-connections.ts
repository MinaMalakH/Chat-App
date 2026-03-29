import dotenv from "dotenv";
import { connectDB } from "./config/database";
import { redis } from "./config/redis";

dotenv.config();
const testConnections = async () => {
  console.log("🧪 Testing database connections...\n");

  // Test MongoDB
  try {
    await connectDB();
    console.log("✅ MongoDB test passed\n");
  } catch (error) {
    console.error("❌ MongoDB test failed:", error);
  }

  // Test Redis
  try {
    await redis.ping();
    console.log("✅ Redis test passed\n");

    // Test set/get
    await redis.set("test_key", "test_value");
    const value = await redis.get("test_key");
    console.log(
      `✅ Redis set/get test: ${value === "test_value" ? "PASSED" : "FAILED"}\n`,
    );
    await redis.del("test_key");
  } catch (error) {
    console.error("❌ Redis test failed:", error);
  }

  process.exit(0);
};

testConnections();
