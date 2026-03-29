import { AuthSocket, SocketServer } from "../types";
import messageService from "../services/messageService";
import Message from "../models/Message";

export const handleAddReaction = (io: SocketServer) => {
  return async (
    socket: AuthSocket,
    data: { messageId: string; emoji: string },
    callback?: (response: any) => void,
  ) => {
    const userId = socket.userId;

    if (!userId) {
      const error = { success: false, error: "Not authenticated" };
      if (callback) callback(error);
      return;
    }

    try {
      const { messageId, emoji } = data;

      if (!messageId || !emoji) {
        throw new Error("Message ID and emoji are required");
      }

      // Add reaction using service
      const message = await messageService.addReaction(
        messageId,
        userId,
        emoji,
      );

      // Emit to conversation participants
      io.to(`conversation:${message.conversationId}`).emit("reaction_added", {
        messageId,
        userId,
        emoji,
        reactions: message.reactions,
      });

      if (callback) {
        callback({ success: true, message });
      }

      console.log(`👍 Reaction added: ${emoji} to message ${messageId}`);
    } catch (error: any) {
      console.error("Add reaction error:", error);

      const errorResponse = {
        success: false,
        error: error.message || "Failed to add reaction",
      };

      if (callback) callback(errorResponse);

      socket.emit("error", {
        message: error.message,
        code: "ADD_REACTION_ERROR",
      });
    }
  };
};

export const handleRemoveReaction = (io: SocketServer) => {
  return async (
    socket: AuthSocket,
    data: { messageId: string },
    callback?: (response: any) => void,
  ) => {
    const userId = socket.userId;

    if (!userId) {
      const error = { success: false, error: "Not authenticated" };
      if (callback) callback(error);
      return;
    }

    try {
      const { messageId } = data;

      if (!messageId) {
        throw new Error("Message ID is required");
      }

      // Remove reaction using service
      const message = await messageService.removeReaction(messageId, userId);

      // Emit to conversation participants
      io.to(`conversation:${message.conversationId}`).emit("reaction_removed", {
        messageId,
        userId,
        reactions: message.reactions,
      });

      if (callback) {
        callback({ success: true, message });
      }

      console.log(`👎 Reaction removed from message ${messageId}`);
    } catch (error: any) {
      console.error("Remove reaction error:", error);

      const errorResponse = {
        success: false,
        error: error.message || "Failed to remove reaction",
      };

      if (callback) callback(errorResponse);

      socket.emit("error", {
        message: error.message,
        code: "REMOVE_REACTION_ERROR",
      });
    }
  };
};
