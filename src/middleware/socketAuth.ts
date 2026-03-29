import jwt from "jsonwebtoken";
import { Socket } from "socket.io";
import { AuthSocket } from "../types";
import User from "../models/User";
import { redis } from "../config/redis";

export const socketAuth = async (
  socket: AuthSocket,
  next: (err?: Error) => void,
): Promise<void> => {
  try {
    // Get token from handshake auth or query
    const token = socket.handshake.auth.token || socket.handshake.query.token;

    if (!token) {
      console.log(`❌ No token provided for socket ${socket.id}`);
      return next(new Error("Authentication error: No token provided"));
    }

    // Verify token
    let decoded: any;
    try {
      decoded = jwt.verify(token as string, process.env.JWT_SECRET!);
    } catch (error: any) {
      console.log(`❌ Invalid token for socket ${socket.id}:`, error.message);
      if (error.name === "TokenExpiredError") {
        return next(new Error("Authentication error: Token expired"));
      }
      return next(new Error("Authentication error: Invalid token"));
    }

    // Check if token exist in Redis(not revoked)
    const tokenExists = await redis.exists(`auth:token:${decoded.userId}`);
    if (!tokenExists) {
      console.log(`❌ Token revoked for socket ${socket.id}`);
      return next(new Error("Authentication error: Token has been revoked"));
    }

    // Get user from database
    const user = await User.findById(decoded.userId);

    if (!user) {
      console.log(`❌ User not found for socket ${socket.id}`);
      return next(new Error("Authentication error: User not found"));
    }

    // Attach user info to socket
    socket.userId = decoded.userId;
    socket.username = decoded.username;

    // Update user's socket Id and status
    await User.findByIdAndUpdate(decoded.userId, {
      socketId: socket.id,
      status: "online",
      lastSeen: new Date(),
    });

    // Store socket mapping in Redis
    await redis.hset("socket:users", socket.id, decoded.userId);
    await redis.hset("user:sockets", decoded.userId, socket.id);

    // Add to online users set
    await redis.sadd("online:users", decoded.userId);

    console.log(
      `✅ Socket authenticated: ${socket.id} → User: ${user.username} (${decoded.userId})`,
    );

    // Continue Socket.IO handshake
    next();
  } catch (error: any) {
    console.error(`❌ Socket auth error for ${socket.id}:`, error.message);
    next(new Error("Authentication error: " + error.message));
  }
};
