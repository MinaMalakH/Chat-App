import { AuthSocket, SocketServer } from "../types";
import { redis } from "../config/redis";
import User from "../models/User";

export const handleConnection = (io: SocketServer) => {
  return async (socket: AuthSocket) => {
    const userId = socket.userId;
    if (!userId) return;
    console.log(`👤 User connected: ${socket.username} (${userId})`);

    try {
      // Join user's personal room
      socket.join(`user:${userId}`);
      console.log(`🏠 Socket ${socket.id} joined room: user:${userId}`);

      // ===== NEW: Auto-join all user's conversations =====
      const Conversation = (await import("../models/Conversation")).default;
      const userConversations = await Conversation.find({
        participants: userId,
      }).select("_id");

      for (const conv of userConversations) {
        const roomName = `conversation:${conv._id}`;
        socket.join(roomName);
        console.log(`🏠 Socket ${socket.id} auto-joined: ${roomName}`);
      }
      // ===== END NEW =====

      // Get all online users
      const onlineUserIds = await redis.smembers("online:users");

      // Notify all online users about this user's status
      io.emit("user_status_changed", {
        userId,
        status: "online",
      });

      // Send list of online users to the newly connected user
      socket.emit("users_online", {
        userIds: onlineUserIds,
      });

      console.log(`✅ Connection setup complete for ${socket.username}`);
    } catch (error) {
      console.error("Connection handler error:", error);
    }
  };
};

export const handleDisconnect = (io: SocketServer) => {
  return async (socket: AuthSocket) => {
    const userId = socket.userId;
    if (!userId) return;
    console.log(`👋 User disconnecting: ${socket.username} (${userId})`);

    try {
      // Update user status in database
      await User.findByIdAndUpdate(userId, {
        status: "offline",
        lastSeen: new Date(),
        socketId: null,
      });

      // Remove from Redis
      await redis.hdel("socket:users", socket.id);
      await redis.hdel("user:sockets", userId);
      await redis.srem("online:users", userId);

      // Remove from typing indicators
      const typingKeys = await redis.keys(`typing:*`);
      for (const key of typingKeys) {
        await redis.hdel(key, userId);
      }

      // Notify all online users about this user's status
      io.emit("user_status_changed", {
        userId,
        status: "offline",
        lastSeen: new Date(),
      });

      console.log(`✅ Disconnection cleanup complete for ${socket.username}`);
    } catch (error) {
      console.error("Disconnection handler error:", error);
    }
  };
};

export const handleUpdateStatus = (io: SocketServer) => {
  return async (socket: AuthSocket, status: "online" | "offline" | "away") => {
    const userId = socket.userId;
    if (!userId) return;

    try {
      // Update status in database
      await User.findByIdAndUpdate(userId, {
        status,
        lastSeen: new Date(),
      });

      // Broadcast status change
      io.emit("user_status_changed", {
        userId,
        status,
        lastSeen: status !== "online" ? new Date() : undefined,
      });
      console.log(`📊 Status updated: ${socket.username} → ${status}`);
    } catch (error) {
      console.error("Update status error:", error);
      socket.emit("error", {
        message: "Failed to update status",
        code: "STATUS_UPDATE_ERROR",
      });
    }
  };
};
