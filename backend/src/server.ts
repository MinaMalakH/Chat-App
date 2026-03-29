import express, { Application, Express } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import dotenv from "dotenv";
import { connectDB } from "./config/database";
import { redis } from "./config/redis";
import { setupSocketIO } from "./config/socket";
import { initializeSocket } from "./socket/socketHandler";
import { errorHandler } from "./middleware/errorHandler";
import authRoutes from "./routes/authRoute";
import conversationRoutes from "./routes/conversationsRoute";
import messageRoutes from "./routes/messagesRoute";
import uploadRoutes from "./routes/uploadRoute";
import mongoose from "mongoose";

// Load environment variables
dotenv.config();

// Create Express app
const app: Express = express();

// Middleware
app.use(
  cors({
    origin: [
      process.env.CLIENT_URL || "http://localhost:3000",
      "http://localhost:5500",
      "http://127.0.0.1:5500",
    ],
    credentials: true,
  }),
);
app.use(helmet());
app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/upload", uploadRoutes);

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "Server is running",
    mongodb:
      mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    redis: redis.status === "ready" ? "connected" : redis.status,
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: "Route not found",
  });
});

// Error handler (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Start server
const startServer = async () => {
  try {
    // Connect to databases
    await connectDB();

    // Setup Socket.IO
    const { httpServer, io } = setupSocketIO(app);

    // Initialize Socket.IO handlers
    initializeSocket(io);

    // Start listening on HTTP server (not Express app)
    httpServer.listen(PORT, () => {
      console.log("\n" + "=".repeat(50));
      console.log("🚀 Server Status");
      console.log("=".repeat(50));
      console.log(`📡 HTTP Server: http://localhost:${PORT}`);
      console.log(`⚡ WebSocket Server: ws://localhost:${PORT}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || "development"}`);
      console.log(`💾 MongoDB: Connected`);
      console.log(`🔴 Redis: ${redis.status}`);
      console.log(`🔗 API Endpoints: http://localhost:${PORT}/api`);
      console.log(`❤️  Health Check: http://localhost:${PORT}/health`);
      console.log("=".repeat(50) + "\n");
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();

export default app;
