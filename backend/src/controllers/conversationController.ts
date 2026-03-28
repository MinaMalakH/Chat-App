import { Response } from "express";
import { AuthRequest } from "../types";
import conversationService from "../services/conversationService";
import { MessageAnalytics } from "../utils/messageAnalytics";

// @desc    Create conversation
// @route   POST /api/conversations
// @access  Private
export const createConversation = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const { type, participantIds, name, avatar } = req.body;

    if (!type || !participantIds) {
      res.status(400).json({
        success: false,
        error: "Type and participantIds are required",
      });
      return;
    }

    const conversation = await conversationService.createConversation(userId, {
      type,
      participantIds,
      name,
      avatar,
    });

    res.status(201).json({
      success: true,
      conversation,
    });
  } catch (error: any) {
    console.error("Create conversation error:", error);

    const statusCode = error.message.includes("not found")
      ? 404
      : error.message.includes("required")
        ? 400
        : error.message.includes("must have")
          ? 400
          : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to create conversation",
    });
  }
};

// @desc    Get all conversations
// @route   GET /api/conversations
// @access  Private
export const getConversations = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const { type, search, page, limit } = req.query;

    const result = await conversationService.getUserConversations(userId, {
      type: type as any,
      search: search as string,
      page: page ? parseInt(page as string) : undefined,
      limit: limit ? parseInt(limit as string) : undefined,
    });

    res.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error("Get conversations error:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to get conversations",
    });
  }
};

// @desc    Get single conversation
// @route   GET /api/conversations/:id
// @access  Private
export const getConversation = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    if (!id) {
      res.status(400).json({ success: false, error: "ID required" });
      return;
    }

    const conversation = await conversationService.getConversationById(
      id,
      userId,
    );

    res.json({
      success: true,
      conversation,
    });
  } catch (error: any) {
    console.error("Get conversation error:", error);

    const statusCode = error.message.includes("not found")
      ? 404
      : error.message.includes("authorized")
        ? 403
        : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to get conversation",
    });
  }
};

// @desc    Add participant to group
// @route   POST /api/conversations/:id/participants
// @access  Private
export const addParticipant = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const { participantId } = req.body;

    if (!participantId) {
      res.status(400).json({
        success: false,
        error: "Participant ID is required",
      });
      return;
    }

    const conversation = await conversationService.addParticipant(
      id,
      userId,
      participantId,
    );

    res.json({
      success: true,
      conversation,
    });
  } catch (error: any) {
    console.error("Add participant error:", error);

    const statusCode = error.message.includes("not found")
      ? 404
      : error.message.includes("authorized")
        ? 403
        : error.message.includes("already")
          ? 400
          : error.message.includes("only")
            ? 400
            : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to add participant",
    });
  }
};

// @desc    Remove participant from group
// @route   DELETE /api/conversations/:id/participants/:participantId
// @access  Private
export const removeParticipant = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const participantId = Array.isArray(req.params.participantId)
      ? req.params.participantId[0]
      : req.params.participantId;

    const conversation = await conversationService.removeParticipant(
      id,
      userId,
      participantId,
    );

    res.json({
      success: true,
      conversation,
    });
  } catch (error: any) {
    console.error("Remove participant error:", error);

    const statusCode = error.message.includes("not found")
      ? 404
      : error.message.includes("authorized") || error.message.includes("Only")
        ? 403
        : error.message.includes("deleted")
          ? 200
          : 500;

    if (error.message.includes("deleted")) {
      res.json({
        success: true,
        message: "Group deleted - minimum participants not met",
      });
      return;
    }

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to remove participant",
    });
  }
};

// @desc    Delete conversation
// @route   DELETE /api/conversations/:id
// @access  Private
export const deleteConversation = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    await conversationService.deleteConversation(id, userId);

    res.json({
      success: true,
      message: "Conversation deleted successfully",
    });
  } catch (error: any) {
    console.error("Delete conversation error:", error);

    const statusCode = error.message.includes("not found")
      ? 404
      : error.message.includes("authorized")
        ? 403
        : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to delete conversation",
    });
  }
};

// @desc    Get conversation analytics
// @route   GET /api/conversation/:id/analytics
// @access  Private
export const getConversationAnalytics = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const { id } = req.params;

    // Verify access
    const conversation = await conversationService.getConversationById(
      id as string,
      userId,
    );

    // Get analytics
    const [activity, responseTime, activeTimes, emojiStats] = await Promise.all(
      [
        MessageAnalytics.getConversationActivity(id as string),
        MessageAnalytics.getResponseTimeStats(id as string),
        MessageAnalytics.getMostActiveTimes(id as string),
        MessageAnalytics.getEmojiStats(id as string),
      ],
    );

    res.json({
      success: true,
      analytics: {
        activity: {
          messagesPerDay: activity,
          description:
            activity > 10
              ? "Very Active"
              : activity > 5
                ? "Active"
                : "Low Activity",
        },
        responseTime,
        activeTimes,
        topEmojis: emojiStats,
      },
    });
  } catch (error: any) {
    console.error("Get conversation analytics error:", error);

    const statusCode = error.message.includes("not found")
      ? 404
      : error.message.includes("authorized")
        ? 403
        : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to get conversation analytics",
    });
  }
};
