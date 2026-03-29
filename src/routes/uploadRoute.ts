import { Router } from "express";
import { authenticate } from "../middleware/auth";
import { uploadImage, uploadFile, uploadAudio } from "../config/cloudinary";
import {
  uploadImageHandler,
  uploadFileHandler,
  uploadAudioHandler,
  deleteFileHandler,
} from "../controllers/uploadController";

const router = Router();

// All routers require authentication
router.use(authenticate);

// Upload routes
router.post("/image", uploadImage.single("image"), uploadImageHandler);
router.post("/file", uploadFile.single("file"), uploadFileHandler);
router.post("/audio", uploadAudio.single("audio"), uploadAudioHandler);

// Delete routes
router.delete("/:publicId", deleteFileHandler);

export default router;
