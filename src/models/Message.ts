import mongoose, { Document, Schema } from "mongoose";

export interface IMessage extends Document {
  conversationId: mongoose.Types.ObjectId;
  sender: mongoose.Types.ObjectId;
  content: string;
  type: "text" | "image" | "file" | "audio";
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  readBy: {
    userId: mongoose.Types.ObjectId;
    readAt: Date;
  }[];
  deliveredTo: mongoose.Types.ObjectId[];
  replyTo?: mongoose.Types.ObjectId;
  reactions: {
    userId: mongoose.Types.ObjectId;
    emoji: string;
  }[];
  edited: boolean;
  editedAt?: Date;
  deleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: "Conversation",
      required: [true, "Conversation ID is required"],
      index: true,
    },
    sender: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Sender is required"],
      index: true,
    },
    content: {
      type: String,
      required: [true, "Message content is required"],
      maxlength: [5000, "Message cannot exceed 5000 characters"],
    },
    type: {
      type: String,
      enum: ["text", "image", "file", "audio"],
      default: "text",
    },
    fileUrl: {
      type: String,
      // URL for uploaded files/images
    },
    fileName: {
      type: String,
      maxlength: 255,
    },
    fileSize: {
      type: Number,
      // File size in bytes
      max: [10485760, "File size cannot exceed 10MB"], // 10MB
    },
    readBy: [
      {
        userId: {
          type: Schema.Types.ObjectId,
          ref: "User",
        },
        readAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    deliveredTo: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    replyTo: {
      type: Schema.Types.ObjectId,
      ref: "Message",
      // Reference to the message being replied to
    },
    reactions: [
      {
        userId: {
          type: Schema.Types.ObjectId,
          ref: "User",
        },
        emoji: {
          type: String,
          maxlength: 10,
        },
      },
    ],
    edited: {
      type: Boolean,
      default: false,
    },
    editedAt: {
      type: Date,
    },
    deleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  },
);

// Compound indexes for efficient queries
messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ conversationId: 1, deleted: 1, createdAt: -1 });
messageSchema.index({ sender: 1, createdAt: -1 });

// Text index for message search
messageSchema.index({ content: "text" });

//Validation: File message must have FileUrl
messageSchema.pre("save", async function () {
  if (
    (this.type === "image" || this.type === "file" || this.type === "audio") &&
    !this.fileUrl
  ) {
    throw new Error(`${this.type} message must have a fileUrl`);
  }
});

// Method to check if user has read the message
messageSchema.methods.isReadBy = function (userId: string): boolean {
  return this.readBy.some(
    (read: { userId: mongoose.Types.ObjectId | string; readAt: Date }) =>
      read.userId.toString() === userId,
  );
};

// Method to check if message is delivered to user
messageSchema.methods.isDeliveredTo = function (userId: string): boolean {
  return this.deliveredTo.some(
    (id: mongoose.Types.ObjectId | string) => id.toString() === userId,
  );
};

// Don't return __v in JSON
messageSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

export default mongoose.model<IMessage>("Message", messageSchema);
