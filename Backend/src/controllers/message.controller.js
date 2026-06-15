import Chat from "../models/Chat.js";
import Message from "../models/Message.js";

export const sendmessage = async (req, res) => {
  try {
    const { chatId, text } = req.body;

    if (!chatId || !text) {
      return res.status(400).json({
        success: false,
        message: "chatId and text are required",
      });
    }

    const senderId = req.user._id;

    const message = await Message.create({
      chatId,
      senderId,
      text,
      status: "Sent",
    });

    await Chat.findByIdAndUpdate(chatId, { lastMessage: text });

    const populatedMessage = await Message.findById(message._id).populate("senderId", "username profilePic");

    const chat = await Chat.findById(chatId);
    if (chat) {
      const receiverId = chat.participants.find(
        (id) => id.toString() !== senderId.toString()
      );
      if (receiverId) {
        req.io.to(receiverId.toString()).emit("receive_message", populatedMessage);
      }
    }

    return res.status(201).json({ success: true, message: populatedMessage });
  } catch (error) {
    console.log(error)
    return res.status(400).json({
      success: false,
      message: "Invalid request",
    });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { chatId } = req.params;

    const messages = await Message.find({ chatId })
      .populate("senderId", "username profilePic")
      .sort({ createdAt: 1 });

    return res.status(200).json({ success: true, messages });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};