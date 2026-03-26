import { SocketServer, AuthSocket } from "../types";
import { socketAuth } from "../middleware/socketAuth";
import {
  handleConnection,
  handleDisconnect,
  handleUpdateStatus,
} from "./presenceHandler";

import { handleTypingStart, handleTypingStop } from "./typingHandler";
import {
  handleSendMessage,
  handleEditMessage,
  handleDeleteMessage,
  handleMarkAsRead,
} from "./messageHandler";

import { handleAddReaction, handleRemoveReaction } from "./reactionHandler";
import { handleJoinConversation, handleLeaveConversation } from "./roomHandler";

export const initializeSocket = (io: SocketServer): SocketServer => {
  console.log("🔌 Initializing Socket.IO server...");

  // Authentication middleware
  io.use(socketAuth);

  // Handle Connections
  io.on("connection", (socket: AuthSocket) => {
    console.log(`\n⚡ New connection: ${socket.id}`);

    // Connection Established
    handleConnection(io)(socket);

    // Room management
    socket.on("join_conversation", (id) =>
      handleJoinConversation(io)(socket, id),
    );

    socket.on("leave_conversation", (id) =>
      handleLeaveConversation(io)(socket, id),
    );

    // Message events
    socket.on("send_message", (data, cb) =>
      handleSendMessage(io)(socket, data, cb),
    );
    socket.on("edit_message", (data, cb) =>
      handleEditMessage(io)(socket, data, cb),
    );
    socket.on("delete_message", (data, cb) =>
      handleDeleteMessage(io)(socket, data, cb),
    );
    socket.on("mark_as_read", (data) => handleMarkAsRead(io)(socket, data));

    // ✅ FIXED: Typing indicators
    socket.on("typing_start", (data) => handleTypingStart(io)(socket, data));
    socket.on("typing_stop", (data) => handleTypingStop(io)(socket, data));

    // ✅ FIXED: Reactions
    socket.on("add_reaction", (data) => handleAddReaction(io)(socket, data));
    socket.on("remove_reaction", (data) =>
      handleRemoveReaction(io)(socket, data),
    );

    // ✅ FIXED: Presence
    socket.on("update_status", (data) => handleUpdateStatus(io)(socket, data));

    // Disconnection
    socket.on("disconnect", () => {
      console.log(`\n⚡ Disconnection: ${socket.id}`);
      handleDisconnect(io)(socket);
    });

    // Error handling
    socket.on("error", (error) => {
      console.error(`\n⚡ Socket error on ${socket.id}:`, error);
    });
  });
  console.log("✅ Socket.IO server initialized\n");
  return io;
};
