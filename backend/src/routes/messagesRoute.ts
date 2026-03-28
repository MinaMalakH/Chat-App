import { Router } from "express";
import { authenticate } from "../middleware/auth";
import {
  sendMessage,
  getMessages,
  editMessage,
  deleteMessage,
  markAsRead,
  addReaction,
  removeReaction,
  searchMessages,
  getMessageStats,
  getMessageHistory,
} from "../controllers/messageController";

const router = Router();

// All routes require authentication
router.use(authenticate);

// Advanced search and stats
router.get("/search", searchMessages);
router.get("/stats", getMessageStats);

// Message routes
router.post("/", sendMessage);
router.get("/:conversationId", getMessages);
router.put("/:id", editMessage);
router.delete("/:id", deleteMessage);

// Message history
router.get("/:id/history", getMessageHistory);

// Read receipts
router.patch("/read", markAsRead);

// Reactions
router.post("/:id/reactions", addReaction);
router.delete("/:id/reactions", removeReaction);

export default router;
