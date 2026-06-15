import express from "express"
import { createchat, getmychats } from "../controllers/chat.controller.js"
import protectRoute from "../middleware/auth.middleware.js"
const router=express.Router()

router.post("/create/chat",protectRoute,createchat)
router.get("/get/chats",protectRoute,getmychats)

export default router