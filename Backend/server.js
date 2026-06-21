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

dotenv.config();

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    credentials: true
  }
});

const onlineUsers = new Map();

app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());
app.use(urlencoded({ extended: true }));
app.use(cookieParser());
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.use((req, res, next) => {
  req.io = io;
  req.onlineUsers = onlineUsers;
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

  socket.on("join", (userId) => {
    console.log("join event received:", userId);
    socket.join(userId);
    onlineUsers.set(userId, socket.id);
    console.log(`User ${userId} joined with socket ${socket.id}`);
    
    io.emit("get_online_users", Array.from(onlineUsers.keys()));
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

  socket.on("disconnect", () => {
    console.log("Disconnected:", socket.id);
    
    let disconnectedUserId = null;
    for (let [userId, socketId] of onlineUsers.entries()) {
      if (socketId === socket.id) {
        onlineUsers.delete(userId);
        disconnectedUserId = userId;
        break;
      }
    }
    if (disconnectedUserId) {
      io.emit("get_online_users", Array.from(onlineUsers.keys()));
    }
  });
});

server.listen(3001, () => {
  conndb();
  console.log("listen on port 3001");
});