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

  // Advanced search with filter
  async searchMessages(
    userId: string,
    query: {
      conversationId?: string;
      search?: string;
      type?: "text" | "image" | "file" | "audio";
      senderId?: string;
      dateFrom?: Date;
      dateTo?: Date;
      hasAttachments?: boolean;
      page?: number;
      limit?: number;
    },
  ): Promise<{ message: IMessage[]; pagination: PaginationMeta }> {
    const {
      conversationId,
      search,
      type,
      senderId,
      dateFrom,
      dateTo,
      hasAttachments,
      page = 1,
      limit = 50,
    } = query;

    // Build filter
    const filter: any = {
      deleted: false,
    };

    // Conversation filter
    if (conversationId) {
      // Verify user is participant
      const conversation = await Conversation.findOne({
        _id: conversationId,
        participants: userId,
      });

      if (!conversation) {
        throw new Error("Conversation not found or access denied");
      }

      filter.conversationId = conversationId;
    } else {
      // Search across all user's conversation
      const userConversations = await Conversation.find({
        participants: userId,
      }).select("_id");

      filter.conversationId = {
        $in: userConversations.map((c) => c._id),
      };
    }

    // Text search
    if (search && search.trim()) {
      filter.$text = { $search: search };
    }

    // Message type filter
    if (type) {
      filter.type = type;
    }

    // Sender filter
    if (senderId) {
      filter.sender = senderId;
    }

    // Date range filter
    if (dateFrom || dateTo) {
      filter.createdAt = {};
      if (dateFrom) filter.createdAt.$gte = dateFrom;
      if (dateTo) filter.createdAt.$lte = dateTo;
    }

    // Has attachments filter
    if (hasAttachments) {
      filter.fileUrl = { $exists: true, $ne: null };
    }

    // Get total count
    const total = await Message.countDocuments(filter);

    // Calculate pagination
    const skip = (page - 1) * limit;
    const pages = Math.ceil(total / limit);

    // Fetch messages
    const messages = await Message.find(filter)
      .populate("sender", "username avatar")
      .populate("conversationId", "name type participants")
      .populate("replyTo", "content sender type")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    return {
      message: messages as IMessage[],
      pagination: {
        page,
        limit,
        total,
        pages,
        hasMore: page < pages,
      },
    };
  }

  // Get message statistics
  async getMessageStats(userId: string, conversationId: string): Promise<any> {
    // Build base filter
    const filter: any = { deleted: false };

    if (conversationId) {
      // Verify user is participant
      const conversation = await Conversation.findOne({
        _id: conversationId,
        participants: userId,
      });

      if (!conversation) {
        throw new Error("Conversation not found or access denied");
      }
      filter.conversationId = conversationId;
    } else {
      // Get all user's conversations
      const userConversations = await Conversation.find({
        participants: userId,
      }).select("_id");
      filter.conversationId = { $in: userConversations.map((c) => c._id) };
    }

    // Aggregate statistics
    const stats = await Message.aggregate([
      { $match: filter },
      {
        $facet: {
          totalMessages: [{ $count: "count" }],
          messagesByType: [{ $group: { _id: "$type", count: { $sum: 1 } } }],
          messagesByDay: [
            {
              $group: {
                _id: {
                  $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
                },
                count: { $sum: 1 },
              },
            },
            { $sort: { _id: -1 } },
            { $limit: 30 }, // Last 30 days
          ],
          topSenders: [
            { $group: { _id: "$sender", count: { $sum: 1 } } },
            { $sort: { count: -1 } },
            { $limit: 10 },
          ],
        },
      },
    ]);

    return {
      total: stats[0].totalMessages[0]?.count || 0,
      byType: stats[0].messagesByType,
      byDay: stats[0].messagesByDay,
      topSenders: stats[0].topSenders,
    };
  }

  // Get edit history of a message
  async getEditHistory(messageId: string, userId: string): Promise<any[]> {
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

    return [
      {
        content: message.content,
        editedAt: message.editedAt || message.createdAt,
        version: message.edited ? 2 : 1,
      },
    ];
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
    if (cached.length === 0) return null;

    const messages = cached.map((msg) => JSON.parse(msg) as IMessage);
    return messages.reverse(); // Reverse to show oldest first
  }

  private async invalidateConversationCache(
    conversationId: string,
  ): Promise<void> {
    const key = `messages:${conversationId}`;
    await redis.del(key);
  }
}

export default new MessageService();
