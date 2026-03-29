import { AuthSocket, SocketServer } from "../types";
import Conversation from "../models/Conversation";

export const handleJoinConversation = (io: SocketServer) => {
  return async (socket: AuthSocket, conversationId: string) => {
    const userId = socket.userId;

    if (!userId || !conversationId) {
      return socket.emit("error", {
        message: "Invalid Data",
        code: "INVALID_DATA",
      });
    }

    try {
      const conversation = await Conversation.findOne({
        _id: conversationId,
        participants: userId,
      });

      if (!conversation) {
        return socket.emit("error", {
          message: "Conversation not found or access denied",
          code: "ACCESS_DENIED",
        });
      }

      // Join the conversation room
      socket.join(`conversation:${conversationId}`);

      console.log(
        `🚪 ${socket.username} joined conversation ${conversationId}`,
      );
    } catch (error: any) {
      console.error("Join conversation error:", error);
      socket.emit("error", {
        message: error.message || "Failed to join conversation",
        code: "JOIN_ERROR",
      });
    }
  };
};

export const handleLeaveConversation = (io: SocketServer) => {
  return async (socket: AuthSocket, conversationId: string) => {
    if (!conversationId) return;

    try {
      socket.leave(`conversation:${conversationId}`);

      console.log(`🚪 ${socket.username} left conversation ${conversationId}`);
    } catch (error: any) {
      console.error("Leave conversation error:", error);
    }
  };
};
