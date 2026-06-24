import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    chatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
    },

    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    text: {
      type: String,
      default: "",
    },

    messageType: {
      type: String,
      enum: ["text", "image", "audio"],
      default: "text",
    },

    fileUrl: {
      type: String,
      default: "",
    },

    deleted: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: ["Sent", "Delivered", "Read"],
      default: "Sent",
    },
  },
  {
    timestamps: true,
  }
);
messageSchema.index({ chatId: 1, createdAt: 1 });
const Message = mongoose.model("Message", messageSchema);
export default Message;