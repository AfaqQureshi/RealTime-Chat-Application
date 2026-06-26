import express, { urlencoded } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import conndb from "./src/config/db.js";
import authroutes from "./src/routes/auth.Router.js";
import chatroutes from "./src/routes/chat.Routes.js";
import messageroutes from "./src/routes/message.Router.js";
import userroutes from "./src/routes/user.router.js";
import inviteroutes from "./src/routes/invite.router.js";
import { Server } from "socket.io";
import http from "http";
import Message from "./src/models/Message.js";
import path from "path";
import redis from "./src/config/redis.js";
import { createAdapter } from "@socket.io/redis-adapter";
import Redis from "ioredis";
import { connectProducer } from "./src/config/kafka.js";
import { startMessageConsumer } from "./src/workers/messageConsumer.js";

dotenv.config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    credentials: true
  }
});

// Setup Redis Adapter for Distributed Socket.IO
const pubClient = new Redis(process.env.REDIS_URL || "redis://localhost:6379");
const subClient = pubClient.duplicate();
io.adapter(createAdapter(pubClient, subClient));

app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());
app.use(urlencoded({ extended: true }));
app.use(cookieParser());
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.use((req, res, next) => {
  req.io = io;
  // req.onlineUsers map is deprecated for distributed setup, 
  // relying on io.to(userId) for routing instead.
  next();
});

app.use("/api/auth", authroutes);
app.use("/chat", chatroutes);
app.use("/message", messageroutes);
app.use("/api/all", userroutes);
app.use("/api/invites", inviteroutes);

app.get("/", (req, res) => {
  return res.status(200).json({
    "message": "Hello"
  });
});

io.on("connection", (socket) => {
  console.log("Socket Connected:", socket.id);

  socket.on("join", async (userId) => {
    console.log("join event received:", userId);
    socket.join(userId);
    socket.userId = userId;
    
    // Add to Redis global online users set
    await redis.sadd("online_users", userId);
    console.log(`User ${userId} joined room ${userId}`);
    
    // Fetch all online users and broadcast
    const onlineUsers = await redis.smembers("online_users");
    io.emit("get_online_users", onlineUsers);
  });

  socket.on("typing", ({ chatId, senderId, receiverId }) => {
    io.to(receiverId).emit("user_typing", { chatId, senderId });
  });

  socket.on("stop_typing", ({ chatId, senderId, receiverId }) => {
    io.to(receiverId).emit("user_stop_typing", { chatId, senderId });
  });

  socket.on("mark_as_read", async ({ chatId, readerId, senderId }) => {
    try {
      await Message.updateMany(
        { chatId, senderId, status: { $ne: "Read" } },
        { $set: { status: "Read" } }
      );
      io.to(senderId).emit("messages_read_receipt", { chatId });
    } catch (error) {
      console.log("Error marking messages as read:", error);
    }
  });

  socket.on("disconnect", async () => {
    console.log("Disconnected:", socket.id);
    
    const userId = socket.userId;
    if (userId) {
      // Check if user has other active sockets (tabs/devices) across the cluster
      const sockets = await io.in(userId).fetchSockets();
      if (sockets.length === 0) {
        // Completely disconnected across all servers
        await redis.srem("online_users", userId);
        const onlineUsers = await redis.smembers("online_users");
        io.emit("get_online_users", onlineUsers);
      }
    }
  });
});

server.listen(3001, async () => {
  conndb();
  console.log("listen on port 3001");

  await connectProducer();
  await startMessageConsumer();
});