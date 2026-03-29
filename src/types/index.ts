import { Request } from "express";
import { Server, Socket } from "socket.io";

// Extend express Request to include userId
export interface AuthRequest extends Request {
  userId?: string;
}

// JWT Payload
export interface JwtPayload {
  userId: string;
  iat: number;
  exp: number;
}

// Auth Response
export interface AuthResponse {
  success: boolean;
  token?: string;
  user?: {
    id: string;
    username: string;
    email: string;
    avatar?: string;
    status: string;
  };
  message?: string;
  error?: string;
}

// API Response wrapper
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

// Conversation types
export interface CreateConversationData {
  type: "direct" | "group";
  participantIds: string[];
  name?: string;
  avatar?: string;
}

export interface ConversationQuery {
  type?: "direct" | "group";
  search?: string;
  page?: number;
  limit?: number;
}

// Message types
export interface SendMessageData {
  conversationId: string;
  content: string;
  type?: "text" | "image" | "file" | "audio";
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  replyTo?: string;
}

export interface MessageQuery {
  conversationId: string;
  page?: number;
  limit?: number;
  before?: Date;
  after?: Date;
  search?: string;
}

export interface UpdateMessageData {
  content: string;
}

//Pagination response
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  pages: number;
  hasMore: boolean;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: PaginationMeta;
}

// Socket.IO Types
export interface AuthSocket extends Socket {
  userId?: string;
  username?: string;
}

export interface ServerToClientEvents {
  // Messages
  new_message: (message: any) => void;
  message_edited: (data: {
    messageId: string;
    content: string;
    editedAt: Date;
  }) => void;
  message_deleted: (data: {
    messageId: string;
    conversationId: string;
  }) => void;
  message_delivered: (data: {
    messageId: string;
    deliveredTo: string[];
  }) => void;
  message_read: (data: {
    messageId: string;
    conversationId: string;
    readBy: any;
  }) => void;

  // Typing indicators
  user_typing: (data: {
    userId: string;
    username: string;
    conversationId: string;
  }) => void;
  user_stopped_typing: (data: {
    userId: string;
    conversationId: string;
  }) => void;

  // Presence
  user_status_changed: (data: {
    userId: string;
    status: "online" | "offline" | "away";
    lastSeen?: Date;
  }) => void;
  users_online: (data: { userIds: string[] }) => void;

  // Conversations
  conversation_created: (conversation: any) => void;
  participant_added: (data: {
    conversationId: string;
    participant: any;
  }) => void;
  participant_removed: (data: {
    conversationId: string;
    userId: string;
  }) => void;
  conversation_deleted: (data: { conversationId: string }) => void;

  // Reactions
  reaction_added: (data: {
    messageId: string;
    userId: string;
    emoji: string;
    reactions: any[];
  }) => void;
  reaction_removed: (data: {
    messageId: string;
    userId: string;
    reactions: any[];
  }) => void;

  // Errors
  error: (data: { message: string; code: string }) => void;
}

export interface ClientToServerEvents {
  // Authentication
  authenticate: (data: {
    token: string;
    callback?: (response: any) => void;
  }) => void;

  // Messages
  send_message: (data: any, callback?: (response: any) => void) => void;
  edit_message: (
    data: { messageId: string; content: string },
    callback?: (response: any) => void,
  ) => void;
  delete_message: (
    data: { messageId: string },
    callback?: (response: any) => void,
  ) => void;
  mark_as_read: (data: {
    conversationId: string;
    messageIds: string[];
  }) => void;

  // Typing indicators
  typing_start: (data: { conversationId: string }) => void;
  typing_stop: (data: { conversationId: string }) => void;

  // Presence
  update_status: (status: "online" | "offline" | "away") => void;

  // Reactions
  add_reaction: (
    data: { messageId: string; emoji: string },
    callback?: (response: any) => void,
  ) => void;
  remove_reaction: (
    data: { messageId: string },
    callback?: (response: any) => void,
  ) => void;

  // Join/Leave rooms
  join_conversation: (conversationId: string) => void;
  leave_conversation: (conversationId: string) => void;
}

export type SocketServer = Server<ClientToServerEvents, ServerToClientEvents>;
