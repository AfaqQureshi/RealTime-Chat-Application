import express from "express";
import { getMessages, sendmessage, deleteMessageForEveryone } from "../controllers/message.controller.js";
import protectRoute from "../middleware/auth.middleware.js";
import { upload } from "../middleware/multer.js";

const router = express.Router();

router.post("/send", protectRoute, upload.single("file"), sendmessage);
router.get("/get/:chatId", protectRoute, getMessages);
router.delete("/delete/:messageId", protectRoute, deleteMessageForEveryone);

export default router;