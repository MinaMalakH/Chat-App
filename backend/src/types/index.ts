import { Request } from "express";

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
