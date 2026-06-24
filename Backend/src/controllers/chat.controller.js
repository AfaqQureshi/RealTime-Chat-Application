import Chat from "../models/Chat.js";
import { getCache, setCache, delCachePattern } from "../config/redis.js";

export const createchat = async (req, res) => {
  try {
    const { receiverid } = req.body;

    if (!receiverid) {
      return res.status(400).json({
        success: false,
        message: "receiverid is required",
      });
    }

    const meri_id = req.user._id.toString();
    const existingChat = await Chat.findOne({
      participants: { $all: [meri_id, receiverid] },
    });

    if (existingChat) {
      return res.status(200).json({ success: true, chat: existingChat });
    }

    const chat = await Chat.create({ participants: [meri_id, receiverid] });

    await delCachePattern(`chats:${meri_id}`);
    await delCachePattern(`chats:${receiverid}`);

    return res.status(201).json({ success: true, chat });
  } catch (error) {
    console.log(error);
    return res.status(400).json({
      success: false,
      message: "Invalid request",
    });
  }
};

export const getmychats = async (req, res) => {
  try {
    const meri_id = req.user._id.toString();
    const cacheKey = `chats:${meri_id}`;

    const cached = await getCache(cacheKey);
    if (cached) {
      return res.status(200).json({ success: true, chats: cached });
    }

    const chats = await Chat.find({ participants: meri_id })
      .populate("participants", "username email profilePic about")
      .sort({ updatedAt: -1 })
      .lean();

    await setCache(cacheKey, chats, 120);

    return res.status(200).json({ success: true, chats });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Invalid",
    });
  }
};