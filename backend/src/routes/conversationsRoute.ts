import { Router } from "express";
import { authenticate } from "../middleware/auth";
import {
  createConversation,
  getConversations,
  getConversation,
  addParticipant,
  removeParticipant,
  deleteConversation,
  getConversationAnalytics,
} from "../controllers/conversationController";

const router = Router();

// All routes require authentication
router.use(authenticate);

// Conversation routes
router.post("/", createConversation);
router.get("/", getConversations);
router.get("/:id", getConversation);
router.delete("/:id", deleteConversation);

// Participant management
router.post("/:id/participants", addParticipant);
router.delete("/:id/participants/:participantId", removeParticipant);

router.get("/:id/analytics", getConversationAnalytics);

export default router;
