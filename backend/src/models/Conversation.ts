import mongoose, { Document, Schema } from "mongoose";

export interface IConversation extends Document {
  type: "direct" | "group";
  participants: mongoose.Types.ObjectId[];
  name?: string;
  avatar?: string;
  createdBy: mongoose.Types.ObjectId;
  lastMessage?: {
    content: string;
    sender: mongoose.Types.ObjectId;
    timestamp: Date;
    type: "text" | "image" | "file" | "audio";
  };
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversation>(
  {
    type: {
      type: String,
      enum: ["direct", "group"],
      required: [true, "Conversation type is required"],
    },
    participants: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
    ],
    name: {
      type: String,
      trim: true,
      maxlength: [100, "Group name cannot exceed 100 characters"],
      // Only required for group chats, validated in application logic
    },
    avatar: {
      type: String,
      // Group avatar URL
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    lastMessage: {
      content: {
        type: String,
        maxlength: 1000,
      },
      sender: {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
      timestamp: {
        type: Date,
      },
      type: {
        type: String,
        enum: ["text", "image", "file", "audio"],
        default: "text",
      },
    },
  },
  { timestamps: true },
);

// Indexes for performance
conversationSchema.index({ participants: 1 });
conversationSchema.index({ type: 1 });
conversationSchema.index({ "lastMessage.timestamp": -1 });
conversationSchema.index({ createdAt: -1 });

// Compound index for finding direct conversations between two users
conversationSchema.index({ type: 1, participants: 1 });

// Validation: Direct chat must have exactly 2 participants
conversationSchema.pre("save", async function () {
  if (this.type === "direct" && this.participants.length !== 2) {
    throw new Error("Direct conversation must have exactly 2 participants");
  }
  if (this.type === "group" && this.participants.length < 2) {
    throw new Error("Group conversation must have at least 2 participants");
  }
});

// Validation: Group chat must have a name
conversationSchema.pre("save", async function () {
  if (this.type === "group" && !this.name) {
    throw new Error("Group conversation must have a name");
  }
});

// Method to check if user is participant
conversationSchema.methods.isParticipant = function (userId: string): boolean {
  return this.participants.some(
    (participantId: mongoose.Types.ObjectId | string) =>
      participantId.toString() === userId,
  );
};

// Don't return __v in JSON
conversationSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.__v;
  return obj;
};

export default mongoose.model<IConversation>(
  "Conversation",
  conversationSchema,
);
