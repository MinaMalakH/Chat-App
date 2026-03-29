import { Server, Socket } from "socket.io";
import { createServer, Server as HTTPServer } from "http";
import { Express } from "express";
import { SocketServer } from "../types";

export const setupSocketIO = (
  app: Express,
): { httpServer: HTTPServer; io: SocketServer } => {
  const httpServer = createServer(app);

  const io: SocketServer = new Server(httpServer, {
    cors: {
      origin: [
        process.env.CLIENT_URL || "http://localhost:3000",
        "http://localhost:5500",
        "http://127.0.0.1:5500",
      ],
      methods: ["GET", "POST"],
      credentials: true,
    },
    // Connection setting
    pingTimeout: 60000, // 60 seconds - how long to wait before considering connection dead
    pingInterval: 25000, // 25 seconds - how often to ping
    upgradeTimeout: 30000, // 30 seconds
    maxHttpBufferSize: 1e6, // 1MB - max message size
    // Transports
    transports: ["websocket", "polling"],
    // Allow upgrades
    allowUpgrades: true,
  });

  // Middleware for logging connections
  io.use((socket, next) => {
    console.log(`⚡ New socket attempting connection: ${socket.id}`);
    next();
  });

  return { httpServer, io };
};
