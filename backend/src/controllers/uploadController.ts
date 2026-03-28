import { Response } from "express";
import { AuthRequest } from "../types";

// @desc    Upload image
// @route   POST /api/upload/image
// @access  Private
export const uploadImageHandler = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        error: "No file uploaded",
      });
      return;
    }

    // Cloudinary automatically uploads and return file info
    const file = req.file as any;

    res.status(200).json({
      success: true,
      file: {
        url: file.path,
        publicId: file.filename,
        format: file.format,
        width: file.width,
        height: file.height,
        size: file.bytes,
        originalName: file.originalname,
      },
    });
  } catch (error: any) {
    console.error("Upload image error:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to upload image",
    });
  }
};

// @desc    Upload file (document)
// @route   POST /api/upload/file
// @access  Private
export const uploadFileHandler = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        error: "No file uploaded",
      });
      return;
    }

    const file = req.file as any;

    res.status(200).json({
      success: true,
      file: {
        url: file.path,
        publicId: file.filename,
        format: file.format,
        size: file.bytes,
        originalName: file.originalname,
        resourceType: "raw",
      },
    });
  } catch (error: any) {
    console.error("Upload file error:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to upload file",
    });
  }
};

// @desc    Upload audio
// @route   POST /api/upload/audio
// @access  Private
export const uploadAudioHandler = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({
        success: false,
        error: "No file uploaded",
      });
      return;
    }

    const file = req.file as any;

    res.status(200).json({
      success: true,
      file: {
        url: file.path,
        publicId: file.filename,
        format: file.format,
        duration: file.duration, // Audio duration in seconds
        size: file.bytes,
        originalName: file.originalname,
        resourceType: "audio",
      },
    });
  } catch (error: any) {
    console.error("Upload audio error:", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to upload audio",
    });
  }
};

// @desc    Delete file
// @route   DELETE /api/upload/:publicId
// @access  Private
export const deleteFileHandler = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  try {
    const { publicId } = req.params;
    if (!publicId) {
      res.status(400).json({
        success: false,
        error: "Public ID is required",
      });
      return;
    }

    const { deleteFile } = await import("../config/cloudinary");
    await deleteFile(publicId as string);

    res.json({
      success: true,
      message: "File deleted successfully",
    });
  } catch (error: any) {
    console.error("Delete file error", error);
    res.status(500).json({
      success: false,
      error: error.message || "Failed to delete file",
    });
  }
};
