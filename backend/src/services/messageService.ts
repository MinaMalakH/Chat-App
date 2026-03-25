import Message, { IMessage } from "../models/Message";
import Conversation from "../models/Conversation";
import conversationService from "./conversationService";
import {
  SendMessageData,
  MessageQuery,
  UpdateMessageData,
  PaginationMeta,
} from "../types";
import { redis } from "../config/redis";

class MessageService {
  // Send message
  async sendMessage(userId: string, data: SendMessageData): Promise<IMessage> {
    const {
      conversationId,
      content,
      type,
      fileUrl,
      fileName,
      fileSize,
      replyTo,
    } = data;

    // Verify conversation exist and user us participant
    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    });

    if (!conversation) {
      throw new Error("Conversation not found or access denied");
    }

    // Validate file message
    if ((type === "image" || type === "file" || type === "audio") && !fileUrl) {
      throw new Error(`${type} message must include a file URL`);
    }

    // Verify reply-to message exists
    if (replyTo) {
      const replyMessage = await Message.findOne({
        _id: replyTo,
        conversationId,
        deleted: false,
      });
      if (!replyMessage) {
        throw new Error("Reply message not found");
      }
    }

    // Get other participants for delivery tracking
    const otherParticipants = conversation.participants.filter(
      (id) => id.toString() !== userId,
    );

    // Create message
    const message = await Message.create({
      conversationId,
      sender: userId,
      content,
      type: type || "text",
      fileUrl,
      fileName,
      fileSize,
      replyTo,
      deliveredTo: otherParticipants,
    });

    // Update conversation's last message
    await conversationService.updateLastMessage(
      conversationId,
      content,
      userId,
      type || "text",
    );

    // Populate sender and reply
    const populated = await message.populate([
      { path: "sender", select: "username avatar" },
      { path: "replyTo", select: "content sender type" },
    ]);

    // cache message
    await this.cacheMessage(populated);

    // Add to conversation message cache (last 50 message)
    await this.addToConversationCache(conversationId, populated);

    return populated;
  }

  // Get messages with pagination
  async getMessages(
    userId: string,
    query: MessageQuery,
  ): Promise<{ messages: IMessage[]; pagination: PaginationMeta }> {
    const {
      conversationId,
      page = 1,
      limit = 50,
      before,
      after,
      search,
    } = query;

    // Verify user is participant
    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    });

    if (!conversation) {
      throw new Error("Conversation not found or access denied");
    }

    // Try to get from cache for first page without filters
    if (page === 1 && !before && !after && !search) {
      const cached = await this.getConversationMessagesCache(conversationId);
      if (cached && cached.length > 0) {
        return {
          messages: cached,
          pagination: {
            page: 1,
            limit: cached.length,
            total: cached.length,
            pages: 1,
            hasMore: false,
          },
        };
      }
    }

    // Build query
    const filter: any = {
      conversationId,
      deleted: false,
    };

    // Date range filters
    if (before) {
      filter.createdAt = { ...filter.createdAt, $lt: before };
    }
    if (after) {
      filter.createdAt = { ...filter.createdAt, $gt: after };
    }

    // Search in message content
    if (search && search.trim()) {
      filter.$text = { $search: search };
    }

    // Get total count
    const total = await Message.countDocuments(filter);

    // Calculate pagination
    const skip = (page - 1) * limit;
    const pages = Math.ceil(total / limit);

    // Fetch messages
    const messages = await Message.find(filter)
      .populate("sender", "username avatar")
      .populate("replyTo", "content sender type")
      .populate("readBy.userId", "username")
      .populate("reactions.userId", "username")
      .sort({ createdAt: -1 }) // Newest first
      .skip(skip)
      .limit(limit)
      .lean();

    return {
      messages: messages.reverse() as IMessage[], // Reverse to show oldest first in chat
      pagination: {
        page,
        limit,
        total,
        pages,
        hasMore: page < pages,
      },
    };
  }

  // Get single message
  async getMessageById(messageId: string, userId: string): Promise<IMessage> {
    const message = await Message.findById(messageId)
      .populate("sender", "username avatar")
      .populate("replyTo", "content sender type");

    if (!message) {
      throw new Error("Message not found");
    }

    // Verify user is participant of the conversation
    const conversation = await Conversation.findOne({
      _id: message.conversationId,
      participants: userId,
    });

    if (!conversation) {
      throw new Error("Access denied");
    }

    return message;
  }

  // Edit message
  async editMessage(
    messageId: string,
    userId: string,
    data: UpdateMessageData,
  ): Promise<IMessage> {
    const { content } = data;

    if (!content || content.trim().length === 0) {
      throw new Error("Content is required");
    }

    const message = await Message.findOne({
      _id: messageId,
      sender: userId,
      deleted: false,
    });

    if (!message) {
      throw new Error("Message not found or access denied");
    }

    // Only text messages can be edited
    if (message.type !== "text") {
      throw new Error("Only text messages can be edited");
    }

    // Update message
    message.content = content;
    message.edited = true;
    message.editedAt = new Date();
    await message.save();

    // Invalidate caches
    await this.invalidateCache(messageId);
    await this.invalidateConversationCache(message.conversationId.toString());

    const populated = await message.populate("sender", "username avatar");
    return populated;
  }

  // Delete message
  async deleteMessage(messageId: string, userId: string): Promise<void> {
    const message = await Message.findOne({
      _id: messageId,
      sender: userId,
    });

    if (!message) {
      throw new Error("Message not found or access denied");
    }

    // Soft delete
    message.deleted = true;
    message.deletedAt = new Date();
    message.content = "This message was deleted";
    await message.save();

    // Invalidate caches
    await this.invalidateCache(messageId);
    await this.invalidateConversationCache(message.conversationId.toString());
  }

  // Mark messages as read
  async markAsRead(
    userId: string,
    conversationId: string,
    messageIds: string[],
  ): Promise<void> {
    // Verify user is participant
    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    });

    if (!conversation) {
      throw new Error("Access denied");
    }

    // Update messages
    await Message.updateMany(
      {
        _id: { $in: messageIds },
        conversationId,
        sender: { $ne: userId }, // Don't mark own messages as read
        "readBy.userId": { $ne: userId }, // Not already read
      },
      {
        $addToSet: {
          readBy: {
            userId,
            readAt: new Date(),
          },
        },
      },
    );

    // Invalidate cache
    await this.invalidateConversationCache(conversationId);
  }

  // Add reaction
  async addReaction(
    messageId: string,
    userId: string,
    emoji: string,
  ): Promise<IMessage> {
    const message = await Message.findById(messageId);

    if (!message) {
      throw new Error("Message not found");
    }

    // Verify user is participant
    const conversation = await Conversation.findOne({
      _id: message.conversationId,
      participants: userId,
    });

    if (!conversation) {
      throw new Error("Access denied");
    }

    // Remove existing reaction from this user
    message.reactions = message.reactions.filter(
      (r) => r.userId.toString() !== userId,
    );

    // Add new reaction
    message.reactions.push({
      userId: userId as any,
      emoji,
    });

    await message.save();

    // Invalidate cache
    await this.invalidateCache(messageId);
    await this.invalidateConversationCache(message.conversationId.toString());

    const populated = await message.populate([
      { path: "sender", select: "username avatar" },
      { path: "reactions.userId", select: "username avatar" },
    ]);

    return populated;
  }

  // Remove reaction
  async removeReaction(messageId: string, userId: string): Promise<IMessage> {
    const message = await Message.findById(messageId);

    if (!message) {
      throw new Error("Message not found");
    }

    // Remove reaction
    message.reactions = message.reactions.filter(
      (r) => r.userId.toString() !== userId,
    );

    await message.save();

    // Invalidate cache
    await this.invalidateCache(messageId);
    await this.invalidateConversationCache(message.conversationId.toString());

    const populated = await message.populate([
      { path: "sender", select: "username avatar" },
      { path: "reactions.userId", select: "username avatar" },
    ]);

    return populated;
  }

  // Cache helpers
  private async cacheMessage(message: IMessage): Promise<void> {
    const key = `message:${message._id}`;
    await redis.setex(key, 3600, JSON.stringify(message)); // 1 hour
  }

  private async invalidateCache(messageId: string): Promise<void> {
    const key = `message:${messageId}`;
    await redis.del(key);
  }

  private async addToConversationCache(
    conversationId: string,
    message: IMessage,
  ): Promise<void> {
    const key = `messages:${conversationId}`;
    await redis.lpush(key, JSON.stringify(message));
    await redis.ltrim(key, 0, 49); // Keep only 50 messages
    await redis.expire(key, 3600); // 1 hour TTL
  }

  private async getConversationMessagesCache(
    conversationId: string,
  ): Promise<IMessage[] | null> {
    const key = `messages:${conversationId}`;
    const cached = await redis.lrange(key, 0, -1);
    return cached.length > 0 ? cached.map((m) => JSON.parse(m)) : null;
  }

  private async invalidateConversationCache(
    conversationId: string,
  ): Promise<void> {
    const key = `messages:${conversationId}`;
    await redis.del(key);
  }
}

export default new MessageService();
