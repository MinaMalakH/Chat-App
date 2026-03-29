import { Response, NextFunction } from "express";
import { AuthRequest } from "../types";
import authService from "../services/authService";

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    // Get token from header
    const authHeader = req.header("Authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        error: "No token provided. Please authenticate.",
      });
      return;
    }

    // Extract token
    const token = authHeader.replace("Bearer ", "");

    // Verify token using service
    const userId = await authService.verifyToken(token);
    // Attach user ID to request
    req.userId = userId;
    next();
  } catch (error: any) {
    console.error("Authentication error:", error);

    const statusCode = error.message.includes("Invalid token")
      ? 401
      : error.message.includes("expired")
        ? 401
        : error.message.includes("revoked")
          ? 401
          : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Authentication failed",
    });
  }
};
