import express from "express";
import { Inviteuser, getmyinvites, respondToInvite } from "../controllers/Invite.controller.js";
import protectRoute from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/send", protectRoute, Inviteuser);
router.get("/my-invites", protectRoute, getmyinvites);
router.patch("/respond", protectRoute, respondToInvite);

export default router;
