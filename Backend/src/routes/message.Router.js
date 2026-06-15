import express from "express";
import { getMessages, sendmessage } from "../controllers/message.controller.js";
import protectRoute from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/send", protectRoute, sendmessage);
router.get("/get/:chatId", protectRoute, getMessages);

export default router