import { AuthSocket, SocketServer } from "../types";
import { redis } from "../config/redis";
import Conversation from "../models/Conversation";

// Store typing timeouts to auto-stop typing
const typingTimeouts = new Map<string, NodeJS.Timeout>();

export const handleTypingStart = (io: SocketServer) => {
  return async (socket: AuthSocket, data: { conversationId: string }) => {
    const userId = socket.userId;
    const username = socket.username;
    if (!userId || !data.conversationId) {
      return socket.emit("error", {
        message: "Invalid typing start data",
        code: "INVALID_DATA",
      });
    }

    try {
      const { conversationId } = data;

      // Verify user is participant
      const conversation = await Conversation.findOne({
        _id: conversationId,
        participants: userId,
      });

      if (!conversation) {
        return socket.emit("error", {
          message: "Conversation not found",
          code: "CONVERSATION_NOT_FOUND",
        });
      }

      // Store in Redis wit TTL
      const typingKey = `typing:${conversationId}`;
      await redis.hset(typingKey, userId, Date.now().toString());
      await redis.expire(typingKey, 10); // Auto-expire after 10 seconds

      // Clear existing timeout for this user in this conversation
      const timeoutKey = `${conversationId}:${userId}`;
      if (typingTimeouts.has(timeoutKey)) {
        clearTimeout(typingTimeouts.get(timeoutKey));
      }

      // auto-stop typing after 5 seconds of inactivity
      const timeout = setTimeout(async () => {
        await redis.hdel(typingKey, userId);

        // Notify other participants
        socket
          .to(`conversation:${conversationId}`)
          .emit("user_stopped_typing", {
            userId,
            conversationId,
          });

        typingTimeouts.delete(timeoutKey);
      }, 5000);

      typingTimeouts.set(timeoutKey, timeout);

      // Emit to other participants in the conversation (not to self)
      socket.to(`conversation:${conversationId}`).emit("user_typing", {
        userId,
        username,
        conversationId,
      });

      console.log(`⌨️  ${username} started typing in ${conversationId}`);
    } catch (error: any) {
      console.error("Typing start error:", error);
      socket.emit("error", {
        message: error.message || "Failed to process typing indicator",
        code: "TYPING_START_ERROR",
      });
    }
  };
};

export const handleTypingStop = (io: SocketServer) => {
  return async (socket: AuthSocket, data: { conversationId: string }) => {
    const userId = socket.userId;
    if (!userId || !data.conversationId) return;

    try {
      const { conversationId } = data;

      // Remove from Redis
      const typingKey = `typing:${conversationId}`;
      await redis.hdel(typingKey, userId);

      // Clear timeout
      const timeoutKey = `${conversationId}:${userId}`;
      if (typingTimeouts.has(timeoutKey)) {
        clearTimeout(typingTimeouts.get(timeoutKey));
        typingTimeouts.delete(timeoutKey);
      }

      // Emit to other participants
      socket.to(`conversation:${conversationId}`).emit("user_stopped_typing", {
        userId,
        conversationId,
      });

      console.log(`⌨️  ${socket.username} stopped typing in ${conversationId}`);
    } catch (error: any) {
      console.error("Typing stop error:", error);
    }
  };
};

// Get currently typing users in conversation
export const getTypingUsers = async (
  conversationId: string,
): Promise<string[]> => {
  try {
    const typingKey = `typing:${conversationId}`;
    const typingData = await redis.hgetall(typingKey);

    const now = Date.now();
    const activeTypers: string[] = [];

    // Filter out stale typing indicators (older than 10 seconds)
    for (const [userId, timestamp] of Object.entries(typingData)) {
      if (now - parseInt(timestamp) < 10000) {
        activeTypers.push(userId);
      } else {
        // Remove stale indicator
        await redis.hdel(typingKey, userId);
      }
    }

    return activeTypers;
  } catch (error) {
    console.error("Get typing users error:", error);
    return [];
  }
};
