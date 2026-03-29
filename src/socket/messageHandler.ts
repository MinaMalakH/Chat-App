import { AuthSocket, SocketServer } from "../types";
import Message from "../models/Message";
import Conversation from "../models/Conversation";
import messageService from "../services/messageService";
import conversationService from "../services/conversationService";
import { redis } from "../config/redis";

const validateFileMessage = (
  type: string,
  fileUrl?: string,
  fileName?: string,
  fileSize?: number,
): { valid: boolean; error?: string } => {
  if (type === "image" || type === "file" || type === "audio") {
    if (!fileUrl) {
      return { valid: false, error: "File URL is required for file messages" };
    }
    if (!fileName) {
      return { valid: false, error: "File name is required for file messages" };
    }
    if (!fileSize || fileSize <= 0) {
      return {
        valid: false,
        error: "Valid File size is required for file messages ",
      };
    }
  }
  return { valid: true };
};

export const handleSendMessage = (io: SocketServer) => {
  return async (
    socket: AuthSocket,
    data: any,
    callback?: (response: any) => void,
  ) => {
    const userId = socket.userId;

    console.log("\n📨 === SEND MESSAGE EVENT ===");
    console.log("User ID:", userId);
    console.log("Data received:", data);

    if (!userId) {
      const error = { success: false, error: "Not authenticated" };
      console.log("❌ Not authenticated");
      if (callback) callback(error);
      return socket.emit("error", {
        message: "Not authenticated",
        code: "NOT_AUTHENTICATED",
      });
    }

    try {
      const {
        conversationId,
        content,
        type,
        fileUrl,
        fileName,
        fileSize,
        replyTo,
      } = data;

      // Validate required fields
      if (!conversationId || !content) {
        const error = {
          success: false,
          error: "Conversation ID and content are required",
        };
        console.log("❌ Missing required fields");
        if (callback) callback(error);
        return;
      }

      // Validate file message data
      const validation = validateFileMessage(type, fileUrl, fileName, fileSize);
      if (!validation.valid) {
        const error = { success: false, error: validation.error };
        console.log("❌ Validation failed:", validation.error);
        if (callback) callback(error);
        return;
      }

      console.log("✅ Sending message via service...");

      // Use message service to send message
      const message = await messageService.sendMessage(userId, {
        conversationId,
        content,
        type: type || "text",
        fileUrl,
        fileName,
        fileSize,
        replyTo,
      });

      console.log("✅ Message created:", message._id);
      console.log("Message type:", message.type);
      if (message.fileUrl) {
        console.log("File URL:", message.fileUrl);
      }

      // Get conversation for participant list
      const conversation = await Conversation.findById(conversationId);
      if (!conversation) {
        throw new Error("Conversation not found");
      }

      console.log("📢 Broadcasting to conversation:", conversationId);

      console.log("Participants:", conversation.participants);

      // Emit to all participants in the conversation
      const roomName = `conversation:${conversationId}`;
      io.to(roomName).emit("new_message", message);
      console.log(`✅ Emitted to room: ${roomName}`);

      // Also emit to user's personal room
      io.to(`user:${userId}`).emit("new_message", message);
      console.log(`✅ Emitted to user:${userId}`);

      // Mark as delivered to online participants
      const deliveredTo: string[] = [];
      for (const participantId of conversation.participants) {
        if (participantId.toString() === userId) continue;

        // Check if participant is online
        const isOnline = await redis.sismember(
          "online:users",
          participantId.toString(),
        );
        if (isOnline) {
          deliveredTo.push(participantId.toString());
        }
      }

      // Update message delivery status
      if (deliveredTo.length > 0) {
        await Message.updateOne(
          { _id: message._id },
          { $set: { deliveredTo } },
        );

        // Notify sender about delivery
        socket.emit("message_delivered", {
          messageId: message._id,
          deliveredTo,
        });

        console.log(`✅ Message delivered to ${deliveredTo.length} user(s)`);
      }

      // Send success callback
      if (callback) {
        callback({
          success: true,
          message,
        });
      }

      console.log(`✅ Message sent successfully`);
      console.log("=== END SEND MESSAGE ===\n");
    } catch (error: any) {
      console.error("Send message error:", error);

      const errorResponse = {
        success: false,
        error: error.message || "Failed to send message",
      };

      if (callback) callback(errorResponse);

      socket.emit("error", {
        message: error.message || "Failed to send message",
        code: "SEND_MESSAGE_ERROR",
      });
    }
  };
};

export const handleEditMessage = (io: SocketServer) => {
  return async (
    socket: AuthSocket,
    data: { messageId: string; content: string },
    callback?: (response: any) => void,
  ) => {
    const userId = socket.userId;

    if (!userId) {
      const error = {
        success: false,
        error: "Not authenticated",
      };
      if (callback) callback(error);
      return;
    }

    try {
      const { messageId, content } = data;
      if (!messageId || !content) {
        throw new Error("Message Id and content are required");
      }

      // User message service to edit
      const message = await messageService.editMessage(messageId, userId, {
        content,
      });

      // Emit to conversation participants
      io.to(`conversation:${message.conversationId}`).emit("message_edited", {
        messageId,
        content,
        editedAt: message.editedAt || new Date(),
      });

      if (callback) {
        callback({
          success: true,
          message,
        });
      }
      console.log(`✏️  Message edited: ${messageId}`);
    } catch (error: any) {
      console.error("Edit message error:", error);

      const errorResponse = {
        success: false,
        error: error.message || "Failed to edit message",
      };

      if (callback) callback(errorResponse);

      socket.emit("error", {
        message: error.message,
        code: "EDIT_MESSAGE_ERROR",
      });
    }
  };
};

export const handleDeleteMessage = (io: SocketServer) => {
  return async (
    socket: AuthSocket,
    data: { messageId: string },
    callback?: (response: any) => void,
  ) => {
    const userId = socket.userId;
    if (!userId) {
      const error = {
        success: false,
        error: "Not authenticated",
      };
      if (callback) callback(error);
      return;
    }

    try {
      const { messageId } = data;
      if (!messageId) {
        throw new Error("Message Id is required");
      }

      // Get message to find conversation
      const message = await Message.findById(messageId);
      if (!message) {
        throw new Error("Message not found");
      }

      const conversationId = message.conversationId.toString();

      // Use message service to delete
      await messageService.deleteMessage(messageId, userId);

      // Emit to conversation participants
      io.to(`conversation:${conversationId}`).emit("message_deleted", {
        messageId,
        conversationId,
      });

      if (callback) {
        callback({
          success: true,
        });
      }
      console.log(`🗑️  Message deleted: ${messageId}`);
    } catch (error: any) {
      console.error("Delete message error:", error);

      const errorResponse = {
        success: false,
        error: error.message || "Failed to delete message",
      };

      if (callback) callback(errorResponse);

      socket.emit("error", {
        message: error.message,
        code: "DELETE_MESSAGE_ERROR",
      });
    }
  };
};

export const handleMarkAsRead = (io: SocketServer) => {
  return async (
    socket: AuthSocket,
    data: { conversationId: string; messageIds: string[] },
  ) => {
    const userId = socket.userId;
    if (!userId || !data.conversationId || !data.messageIds) {
      return;
    }

    try {
      const { conversationId, messageIds } = data;

      // Use message service to mark as read
      await messageService.markAsRead(userId, conversationId, messageIds);

      // Get conversation to find sender
      const messages = await Message.find({
        _id: { $in: messageIds },
      }).distinct("sender");

      // Notify message senders about read receipt
      for (const senderId of messages) {
        if (senderId.toString() !== userId) {
          io.to(`user:${senderId}`).emit("message_read", {
            conversationId,
            messageId: messageIds[0],
            readBy: {
              userId,
              readAt: new Date(),
            },
          });
        }
      }

      console.log(
        `👁️  Messages marked as read in ${conversationId} by ${socket.username}`,
      );
    } catch (error: any) {
      console.error("Mark as read error:", error);
      socket.emit("error", {
        message: error.message || "Failed to mark messages as read",
        code: "MARK_READ_ERROR",
      });
    }
  };
};
