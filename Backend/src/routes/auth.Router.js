import express from "express"
import { firebaseAuth, login, register } from "../controllers/auth.controller.js";
import protectRoute from "../middleware/auth.middleware.js";
import { upload } from "../middleware/multer.js";
import verifyFirebaseToken from "../middleware/verifyFirebaseToken.js";
import User from "../models/User.js";
const router=express.Router();
router.post("/firebase", verifyFirebaseToken, upload.single("profilePic"), firebaseAuth);
export default router;