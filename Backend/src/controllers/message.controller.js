import Chat from "../models/Chat.js";
import Message from "../models/Message.js";
import { uploadToCloudinary } from "../utils/cloudinary.js";
import { getCache, setCache, delCache } from "../config/redis.js";
import { produceMessage, isKafkaReady } from "../config/kafka.js";
import mongoose from "mongoose";

export const sendmessage = async (req, res) => {
  try {
    const { chatId, text, messageType } = req.body;

    if (!chatId) {
      return res.status(400).json({
        success: false,
        message: "chatId is required",
      });
    }

    const senderId = req.user._id.toString();
    let fileUrl = "";
    let finalType = messageType || "text";

    if (req.file) {
      const cloudinaryUrl = await uploadToCloudinary(req.file.path);
      if (cloudinaryUrl) {
        fileUrl = cloudinaryUrl;
        if (!messageType) {
          if (req.file.mimetype.startsWith("image/")) {
            finalType = "image";
          } else if (req.file.mimetype.startsWith("audio/")) {
            finalType = "audio";
          }
        }
      }
    }

    if (!text && !fileUrl) {
      return res.status(400).json({
        success: false,
        message: "Message content is required",
      });
    }

    let lastMsgText = text || "";
    if (finalType === "image") {
      lastMsgText = "📷 Image";
    } else if (finalType === "audio") {
      lastMsgText = "🎵 Voice message";
    }

    const messageId = new mongoose.Types.ObjectId();
    const now = new Date().toISOString();

    const messageData = {
      _id: messageId,
      chatId,
      senderId,
      text: text || "",
      messageType: finalType,
      fileUrl,
      status: "Sent",
      createdAt: now,
      updatedAt: now,
    };

    const chat = await Chat.findById(chatId).lean();
    const participantIds = chat ? chat.participants.map((p) => p.toString()) : [];

    const socketPayload = {
      ...messageData,
      senderId: {
        _id: senderId,
        username: req.user.username,
        profilePic: req.user.profilePic,
      },
    };

    if (isKafkaReady()) {
      await produceMessage("chat_messages", {
        ...messageData,
        lastMsgText,
        participantIds,
      });

      if (chat) {
        participantIds.forEach((pid) => {
          req.io.to(pid).emit("receive_message", socketPayload);
        });
      }

      return res.status(201).json({ success: true, message: socketPayload });
    }

    const message = await Message.create(messageData);
    await Chat.findByIdAndUpdate(chatId, { lastMessage: lastMsgText });
    const populatedMessage = await Message.findById(message._id).populate("senderId", "username profilePic");

    if (chat) {
      participantIds.forEach((pid) => {
        delCache(`messages:${chatId}`, `chats:${pid}`);
        req.io.to(pid).emit("receive_message", populatedMessage);
      });
    }

    return res.status(201).json({ success: true, message: populatedMessage });
  } catch (error) {
    console.log(error);
    return res.status(400).json({
      success: false,
      message: "Invalid request",
    });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { chatId } = req.params;
    const cacheKey = `messages:${chatId}`;

    const cached = await getCache(cacheKey);
    if (cached) {
      return res.status(200).json({ success: true, messages: cached });
    }

    const messages = await Message.find({ chatId })
      .populate("senderId", "username profilePic")
      .sort({ createdAt: 1 })
      .lean();

    await setCache(cacheKey, messages, 60);

    return res.status(200).json({ success: true, messages });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const deleteMessageForEveryone = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user._id;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    if (message.senderId.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized",
      });
    }

    message.deleted = true;
    message.text = "This message was deleted";
    message.fileUrl = "";
    await message.save();

    const chat = await Chat.findById(message.chatId);
    if (chat) {
      const lastMsg = await Message.findOne({ chatId: message.chatId }).sort({ createdAt: -1 });
      if (lastMsg && lastMsg._id.toString() === message._id.toString()) {
        chat.lastMessage = "🚫 This message was deleted";
        await chat.save();
      }

      chat.participants.forEach((pId) => {
        const pid = pId.toString();
        delCache(`messages:${message.chatId}`, `chats:${pid}`);
        req.io.to(pid).emit("message_deleted", {
          messageId: message._id,
          chatId: message.chatId,
          lastMessage: chat.lastMessage,
        });
      });
    }

    return res.status(200).json({ success: true, message });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};