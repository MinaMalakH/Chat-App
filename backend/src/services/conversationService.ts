import Conversation, { IConversation } from "../models/Conversation";
import User from "../models/User";
import {
  CreateConversationData,
  ConversationQuery,
  PaginationMeta,
} from "../types";
import { redis } from "../config/redis";

class ConversationService {
  // Create new Conversation
  async createConversation(
    userId: string,
    data: CreateConversationData,
  ): Promise<IConversation> {
    const { type, participantIds, name, avatar } = data;

    // Validate participants exist
    const participantCount = await User.countDocuments({
      _id: { $in: participantIds },
    });

    if (participantCount !== participantIds.length) {
      throw new Error("One or more participants not found");
    }

    // Include creator in participants
    const allParticipants = [userId, ...participantIds];
    const uniqueParticipants = [...new Set(allParticipants)];

    // For direct chat, check if conversation already exists
    if (type === "direct") {
      if (participantIds.length !== 1) {
        throw new Error("Direct chat must have exactly one other participant");
      }

      // Check for existing direct conversation
      const existingConversation = await Conversation.findOne({
        type: "direct",
        participants: { $all: uniqueParticipants, $size: 2 },
      }).populate("participants", "username avatar status lastSeen");

      if (existingConversation) {
        return existingConversation;
      }
    }

    // Validate group chat requirements
    if (type === "group") {
      if (!name || name.trim().length === 0) {
        throw new Error("Group name is required");
      }
      if (uniqueParticipants.length < 2) {
        throw new Error("Group must have at least 2 participants");
      }
    }

    // Create Conversation
    const conversation = await Conversation.create({
      type,
      participants: uniqueParticipants,
      name: type === "group" ? name : undefined,
      avatar: type === "group" ? avatar : undefined,
      createdBy: userId,
    });

    // Populate participants
    const populated = await conversation.populate(
      "participants",
      "username avatar status lastSeen",
    );

    // Cache conversation
    await this.cacheConversation(populated);

    return populated;
  }

  // Get user's conversation
  async getUserConversations(
    userId: string,
    query: ConversationQuery = {},
  ): Promise<{ conversations: IConversation[]; pagination: PaginationMeta }> {
    const { type, search, page = 1, limit = 20 } = query;

    // Build Query
    const filter: any = {
      participants: userId,
    };

    if (type) {
      filter.type = type;
    }

    // Search in group names
    if (search && search.trim()) {
      filter.$or = [{ name: { $regex: search, $options: "i" } }];
    }

    // Get total count
    const total = await Conversation.countDocuments(filter);

    // Calculate pagination
    const skip = (page - 1) * limit;
    const pages = Math.ceil(total / limit);

    // Fetch Conversations
    const conversations = await Conversation.find(filter)
      .populate("participants", "username avatar status lastSeen")
      .populate("lastMessage.sender", "username avatar")
      .sort({ "lastMessage.timestamp": -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    return {
      conversations: conversations as IConversation[],
      pagination: {
        page,
        limit,
        total,
        pages,
        hasMore: page < pages,
      },
    };
  }

  // Get single conversation
  async getConversationById(
    conversationId: string,
    userId: string,
  ): Promise<IConversation> {
    // Try cache first
    const cached = await this.getCachedConversation(conversationId);
    if (cached) {
      // Verify user is participant
      if (!cached.participants.some((p: any) => p._id.toString() === userId)) {
        throw new Error("Not authorized to access this conversation");
      }
      return cached;
    }

    // Fetch from database
    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: userId,
    })
      .populate("participants", "username avatar status lastSeen")
      .populate("lastMessage.sender", "username avatar");

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    // Cache if
    await this.cacheConversation(conversation);

    return conversation;
  }
  // Add participant to group
  async addParticipant(
    conversationId: string,
    userId: string,
    newParticipantId: string,
  ): Promise<IConversation> {
    // Get conversation
    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    // Check if user is participant
    if (!conversation.participants.includes(userId as any)) {
      throw new Error("Not authorized");
    }

    // Only groups can add participants
    if (conversation.type !== "group") {
      throw new Error("Can only add participants tp group chats");
    }

    // Check if new participant exists
    const newParticipant = await User.findById(newParticipantId);
    if (!newParticipant) {
      throw new Error("User not found");
    }

    // Check if already participant
    if (conversation.participants.includes(newParticipantId as any)) {
      throw new Error("User is already a participant");
    }

    // Add participant
    conversation.participants.push(newParticipantId as any);
    await conversation.save();

    // Invalidate cache
    await this.invalidateCache(conversationId);

    const populate = await conversation.populate(
      "participants",
      "username avatar status lastSeen",
    );

    return populate;
  }
  // Remove participant from group
  async removeParticipant(
    conversationId: string,
    userId: string,
    participantIdToRemove: string,
  ): Promise<IConversation> {
    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    // Check authorization
    if (!conversation.participants.includes(userId as any)) {
      throw new Error("Not authorized");
    }

    // Only groups
    if (conversation.type !== "group") {
      throw new Error("Can only remove participants from group chat");
    }

    // Creator of Self can remove
    const isCreator = conversation.createdBy.toString() === userId;
    const isSelf = participantIdToRemove === userId;

    // Remove participant
    conversation.participants = conversation.participants.filter(
      (id) => id.toString() !== participantIdToRemove,
    );

    // If less than 2 participants, delete conversation
    if (conversation.participants.length < 2) {
      await conversation.deleteOne();
      await this.invalidateCache(conversationId);
      throw new Error("Group deleted - Minimus participants not met");
    }

    await conversation.save();
    await this.invalidateCache(conversationId);

    const populated = await conversation.populate(
      "participants",
      "username avatar status lastSeen",
    );

    return populated;
  }

  // Delete conversation
  async deleteConversation(
    conversationId: string,
    userId: string,
  ): Promise<void> {
    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    // Check  if user is participant
    if (!conversation.participants.includes(userId as any)) {
      throw new Error("Not authorized");
    }

    // For direct chats or if user is creator
    const canDelete =
      conversation.type === "direct" ||
      conversation.createdBy.toString() === userId;

    if (!canDelete) {
      throw new Error("Only creator can delete group conversations");
    }

    await conversation.deleteOne();
    await this.invalidateCache(conversationId);
  }

  // Update last message
  async updateLastMessage(
    conversationId: string,
    content: string,
    senderId: string,
    type: "text" | "image" | "file" | "audio",
  ): Promise<void> {
    await Conversation.findByIdAndUpdate(conversationId, {
      $set: {
        lastMessage: {
          content,
          sender: senderId,
          timestamp: new Date(),
          type,
        },
      },
    });

    // Invalidate cache
    await this.invalidateCache(conversationId);
  }

  // Cache helpers
  private async cacheConversation(conversation: IConversation): Promise<void> {
    const key = `conversation:${conversation._id}`;
    await redis.setex(key, 3600, JSON.stringify(conversation)); // 1 hour
  }

  private async getCachedConversation(
    conversationId: string,
  ): Promise<IConversation | null> {
    const key = `conversation:${conversationId}`;
    const cached = await redis.get(key);
    return cached ? JSON.parse(cached) : null;
  }

  private async invalidateCache(conversationId: string): Promise<void> {
    const key = `conversation:${conversationId}`;
    await redis.del(key);
  }
}

export default new ConversationService();
