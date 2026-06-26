import { Kafka, logLevel } from "kafkajs";
import dotenv from "dotenv";

dotenv.config();

const kafka = new Kafka({
  clientId: "chat-app",
  brokers: [process.env.KAFKA_BROKER || "localhost:9092"],
  logLevel: logLevel.WARN,
  retry: {
    initialRetryTime: 300,
    retries: 5,
  },
});

const producer = kafka.producer();
const consumer = kafka.consumer({ groupId: "chat-message-group" });
const admin = kafka.admin();

let isProducerConnected = false;

export const connectProducer = async () => {
  try {
    await admin.connect();
    const topics = await admin.listTopics();
    if (!topics.includes("chat_messages")) {
      await admin.createTopics({
        topics: [
          {
            topic: "chat_messages",
            numPartitions: 3,
            replicationFactor: 1,
          },
        ],
      });
      console.log("Kafka topic 'chat_messages' created");
    }
    await admin.disconnect();

    await producer.connect();
    isProducerConnected = true;
    console.log("Kafka producer connected");
  } catch (err) {
    isProducerConnected = false;
    console.log("Kafka producer unavailable:", err.message);
  }
};

export const produceMessage = async (topic, message) => {
  if (!isProducerConnected) return false;
  try {
    await producer.send({
      topic,
      messages: [
        {
          key: message.chatId,
          value: JSON.stringify(message),
        },
      ],
    });
    return true;
  } catch (err) {
    console.log("Kafka produce error:", err.message);
    return false;
  }
};

export const isKafkaReady = () => isProducerConnected;

export { kafka, producer, consumer };
export default kafka;
