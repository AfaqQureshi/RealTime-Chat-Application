import express from "express"
import { login, register } from "../controllers/auth.controller.js";
import protectRoute from "../middleware/auth.middleware.js";
import { upload } from "../middleware/multer.js";
const router=express.Router();

router.post("/register",upload.single("profilePic"),register)
router.post("/login",login)

export default router
