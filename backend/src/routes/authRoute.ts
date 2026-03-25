import { Router } from "express";
import {
  register,
  login,
  getMe,
  logout,
  updateProfile,
  changePassword,
} from "../controllers/authController";

import { authenticate } from "../middleware/auth";

const router = Router();

// Public routes
router.post("/register", register);
router.post("/login", login);

// Private routes
router.get("/me", authenticate, getMe);
router.post("/logout", authenticate, logout);
router.put("/profile", authenticate, updateProfile);
router.put("/password", authenticate, changePassword);

export default router;
