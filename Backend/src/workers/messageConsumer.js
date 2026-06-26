import { consumer } from "../config/kafka.js";
import Message from "../models/Message.js";
import Chat from "../models/Chat.js";
import { delCache } from "../config/redis.js";

const BATCH_SIZE = 50;
const FLUSH_INTERVAL_MS = 2000;

let messageBuffer = [];
let flushTimer = null;

const flushMessages = async () => {
  if (messageBuffer.length === 0) return;

  const batch = messageBuffer.splice(0, BATCH_SIZE);

  try {
    await Message.insertMany(batch, { ordered: false });

    const chatUpdates = {};
    batch.forEach((msg) => {
      chatUpdates[msg.chatId] = msg.lastMsgText || msg.text || "";
    });

    const bulkOps = Object.entries(chatUpdates).map(([chatId, lastMessage]) => ({
      updateOne: {
        filter: { _id: chatId },
        update: { $set: { lastMessage } },
      },
    }));

    if (bulkOps.length > 0) {
      await Chat.bulkWrite(bulkOps);
    }

    const cacheKeys = new Set();
    for (const msg of batch) {
      cacheKeys.add(`messages:${msg.chatId}`);
    }
    for (const chatId of Object.keys(chatUpdates)) {
      const chat = await Chat.findById(chatId).lean();
      if (chat) {
        chat.participants.forEach((pId) => {
          cacheKeys.add(`chats:${pId.toString()}`);
        });
      }
    }
    if (cacheKeys.size > 0) {
      await delCache(...cacheKeys);
    }

    console.log(`Kafka consumer: flushed ${batch.length} messages to MongoDB`);
  } catch (err) {
    console.error("Kafka consumer flush error:", err.message);
    messageBuffer.unshift(...batch);
  }
};

const startFlushTimer = () => {
  if (flushTimer) return;
  flushTimer = setInterval(async () => {
    await flushMessages();
  }, FLUSH_INTERVAL_MS);
};

export const startMessageConsumer = async () => {
  try {
    await consumer.connect();
    console.log("Kafka consumer connected");

    await consumer.subscribe({ topic: "chat_messages", fromBeginning: false });

    startFlushTimer();

    await consumer.run({
      eachMessage: async ({ message }) => {
        try {
          const msgData = JSON.parse(message.value.toString());

          const { lastMsgText, participantIds, ...dbMessage } = msgData;

          messageBuffer.push({ ...dbMessage, lastMsgText });

          if (messageBuffer.length >= BATCH_SIZE) {
            await flushMessages();
          }
        } catch (err) {
          console.error("Kafka consumer parse error:", err.message);
        }
      },
    });
  } catch (err) {
    console.error("Kafka consumer startup error:", err.message);
  }
};

export const stopMessageConsumer = async () => {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  await flushMessages();
  await consumer.disconnect();
};
