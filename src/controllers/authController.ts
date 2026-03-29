import { Request, Response } from "express";
import authService from "../services/authService";
import { AuthRequest } from "../types";

// @desc    Register new User
// @route   POST /api/auth/register
// @access  Public
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, email, password } = req.body;

    const result = await authService.register({ username, email, password });

    res.status(201).json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error("Register error:", error);

    const statusCode = error.message.includes("already exists")
      ? 400
      : error.message.includes("provide")
        ? 400
        : error.message.includes("must be")
          ? 400
          : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Registration failed",
    });
  }
};

// @desc    Login User
// @route   POST /api/auth/login
// @access  Public
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    const result = await authService.login({ email, password });

    res.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error("Login error:", error);

    const statusCode = error.message.includes("Invalid credentials")
      ? 401
      : error.message.includes("provide")
        ? 400
        : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Login failed",
    });
  }
};

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await authService.getUserProfile(req.userId!);
    res.json({
      success: true,
      user,
    });
  } catch (error: any) {
    console.error("Get me error:", error);

    const statusCode = error.message.includes("not found") ? 404 : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to get user",
    });
  }
};

// @desc    Logout user
// @route   POST /api/auth/logout
// @access  Private
export const logout = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    await authService.logout(req.userId!);

    res.json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error: any) {
    console.error("Logout error:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Logout failed",
    });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateProfile = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { username, avatar } = req.body;

    const user = await authService.updateProfile(req.userId!, {
      username,
      avatar,
    });

    res.json({
      success: true,
      user,
    });
  } catch (error: any) {
    console.error("update profile error: ", error);
    const statusCode = error.message.includes("already taken")
      ? 400
      : error.message.includes("not found")
        ? 404
        : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to update profile",
    });
  }
};

// @desc    Change password
// @route   PUT /api/auth/password
// @access  Private
export const changePassword = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      res.status(400).json({
        success: false,
        error: "Please provide current password and new password",
      });
      return;
    }

    await authService.changePassword(req.userId!, currentPassword, newPassword);

    res.json({
      success: true,
      message: "Password changed successfully. Please login again.",
    });
  } catch (error: any) {
    console.error("Change password error:", error);

    const statusCode = error.message.includes("incorrect")
      ? 400
      : error.message.includes("must be")
        ? 400
        : error.message.includes("not found")
          ? 404
          : 500;

    res.status(statusCode).json({
      success: false,
      error: error.message || "Failed to change password",
    });
  }
};
