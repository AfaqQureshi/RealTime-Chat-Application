import { consumer } from "../config/kafka.js";
import Message from "../models/Message.js";
import Chat from "../models/Chat.js";
import { delCache } from "../config/redis.js";

export const startMessageConsumer = async () => {
  try {
    await consumer.connect();
    console.log("Kafka consumer connected");

    await consumer.subscribe({ topic: "chat_messages", fromBeginning: false });

    await consumer.run({
      eachBatchAutoResolve: false,
      eachBatch: async ({ batch, resolveOffset, heartbeat, commitOffsetsIfNecessary }) => {
        const messagesToSave = [];
        const chatUpdates = {};

        for (const message of batch.messages) {
          try {
            const msgData = JSON.parse(message.value.toString());
            const { lastMsgText, participantIds, ...dbMessage } = msgData;

            messagesToSave.push({ ...dbMessage, lastMsgText });
            chatUpdates[dbMessage.chatId] = lastMsgText || dbMessage.text || "";

            resolveOffset(message.offset);
          } catch (err) {
            console.error("Kafka consumer parse error within batch:", err.message);
          }
        }

        if (messagesToSave.length > 0) {
          try {
            await Message.insertMany(messagesToSave, { ordered: false });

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
            for (const msg of messagesToSave) {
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

            console.log(`Kafka consumer: successfully processed and saved batch of ${messagesToSave.length} messages`);
          } catch (err) {
            console.error("Kafka consumer batch save error:", err.message);
            throw err; 
          }
        }

        await commitOffsetsIfNecessary();
        await heartbeat();
      },
    });
  } catch (err) {
    console.error("Kafka consumer startup/running error:", err.message);
  }
};

export const stopMessageConsumer = async () => {
  await consumer.disconnect();
};
