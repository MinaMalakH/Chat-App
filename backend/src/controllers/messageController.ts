import { Response } from "express";
import { AuthRequest } from "../types";
import messageService from "../services/messageService";

// @desc    Send message
// @route   POST /api/messages
// @access  Private
export const sendMessage = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const {
      conversationId,
      content,
      type,
      fileUrl,
      fileName,
      fileSize,
      replyTo,
    } = req.body;

    if (!conversationId || !content) {
      res.status(400).json({
        success: false,
        error: "Conversation ID and content are required",
      });
      return;
    }

    const message = await messageService.sendMessage(userId, {
      conversationId,
      content,
      type,
      fileUrl,
      fileName,
      fileSize,
      replyTo,
    });

    res.status(201).json({
      success: true,
      message,
    });
  } catch (error: any) {
    console.error("Send message error:", error);

    const statusCode =
      error.message.includes("not found") ||
      error.message.includes("access denied")
        ? 404
        : error.message.includes("must include")
          ? 400
          : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to send message",
    });
  }
};

// @desc    Get messages
// @route   GET /api/messages/:conversationId
// @access  Private
export const getMessages = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const conversationId = req.params.conversationId as string;
    const { page, limit, before, after, search } = req.query;

    const result = await messageService.getMessages(userId, {
      conversationId,
      page: page ? parseInt(page as string) : undefined,
      limit: limit ? parseInt(limit as string) : undefined,
      before: before ? new Date(before as string) : undefined,
      after: after ? new Date(after as string) : undefined,
      search: search as string,
    });

    res.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error("Get messages error:", error);

    const statusCode =
      error.message.includes("not found") ||
      error.message.includes("access denied")
        ? 404
        : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to get messages",
    });
  }
};

// @desc    Edit message
// @route   PUT /api/messages/:id
// @access  Private
export const editMessage = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const id = req.params.id as string;
    const { content } = req.body;

    if (!content) {
      res.status(400).json({
        success: false,
        error: "Content is required",
      });
      return;
    }

    const message = await messageService.editMessage(id, userId, { content });

    res.json({
      success: true,
      message,
    });
  } catch (error: any) {
    console.error("Edit message error:", error);

    const statusCode =
      error.message.includes("not found") ||
      error.message.includes("access denied")
        ? 404
        : error.message.includes("Only")
          ? 400
          : error.message.includes("required")
            ? 400
            : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to edit message",
    });
  }
};

// @desc    Delete message
// @route   DELETE /api/messages/:id
// @access  Private
export const deleteMessage = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const id = req.params.id as string;

    await messageService.deleteMessage(id, userId);

    res.json({
      success: true,
      message: "Message deleted successfully",
    });
  } catch (error: any) {
    console.error("Delete message error:", error);

    const statusCode =
      error.message.includes("not found") ||
      error.message.includes("access denied")
        ? 404
        : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to delete message",
    });
  }
};

// @desc    Mark messages as read
// @route   PATCH /api/messages/read
// @access  Private
export const markAsRead = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const { conversationId, messageIds } = req.body;

    if (!conversationId || !messageIds || !Array.isArray(messageIds)) {
      res.status(400).json({
        success: false,
        error: "Conversation ID and message IDs array are required",
      });
      return;
    }

    await messageService.markAsRead(userId, conversationId, messageIds);

    res.json({
      success: true,
      message: "Messages marked as read",
    });
  } catch (error: any) {
    console.error("Mark as read error:", error);

    const statusCode = error.message.includes("Access denied") ? 403 : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to mark messages as read",
    });
  }
};

// @desc    Add reaction
// @route   POST /api/messages/:id/reactions
// @access  Private
export const addReaction = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const id = req.params.id as string;
    const { emoji } = req.body;

    if (!emoji) {
      res.status(400).json({
        success: false,
        error: "Emoji is required",
      });
      return;
    }

    const message = await messageService.addReaction(id, userId, emoji);

    res.json({
      success: true,
      message,
    });
  } catch (error: any) {
    console.error("Add reaction error:", error);

    const statusCode = error.message.includes("not found")
      ? 404
      : error.message.includes("Access denied")
        ? 403
        : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to add reaction",
    });
  }
};

// @desc    Remove reaction
// @route   DELETE /api/messages/:id/reactions
// @access  Private
export const removeReaction = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const id = req.params.id as string;

    const message = await messageService.removeReaction(id, userId);

    res.json({
      success: true,
      message,
    });
  } catch (error: any) {
    console.error("Remove reaction error:", error);

    const statusCode = error.message.includes("not found") ? 404 : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to remove reaction",
    });
  }
};

// @desc   Advanced message search
// @route  GET /api/messages/search
// @access Private
export const searchMessages = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const {
      conversationId,
      search,
      type,
      senderId,
      dateFrom,
      dateTo,
      hasAttachments,
      page,
      limit,
    } = req.query;

    const result = await messageService.searchMessages(userId, {
      conversationId: conversationId as string,
      search: search as string,
      type: type as any,
      senderId: senderId as string,
      dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
      dateTo: dateTo ? new Date(dateTo as string) : undefined,
      hasAttachments: hasAttachments === " true",
      page: page ? parseInt(page as string) : undefined,
      limit: limit ? parseInt(limit as string) : undefined,
    });

    res.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error("Search message error:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to search messages",
    });
  }
};

// @desc    Get message statistics
// @route   Get /api/messages/stats
// @access  Private
export const getMessageStats = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const { conversationId } = req.query;

    const stats = await messageService.getMessageStats(
      userId,
      conversationId as string,
    );

    res.json({
      success: true,
      stats,
    });
  } catch (error: any) {
    console.error("Get message stats error:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to get message statistics",
    });
  }
};

// @desc    Get message edit history
// @route   Get /api/messages/:id/history
// @access  Private
export const getMessageHistory = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const userId = req.userId!;
    const { id } = req.params;

    const history = await messageService.getEditHistory(id as string, userId);

    res.json({
      success: true,
      history,
    });
  } catch (error: any) {
    console.error("Get message history error:", error);
    const statusCode = error.message.includes("not found")
      ? 404
      : error.message.includes("Access denied")
        ? 403
        : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to get message history",
    });
  }
};
