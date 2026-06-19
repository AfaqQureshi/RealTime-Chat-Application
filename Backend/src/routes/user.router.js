import express from "express"
import protectRoute from "../middleware/auth.middleware.js";
import { editProfile, getallusers } from "../controllers/users.controller.js";
import { upload } from "../middleware/multer.js";
const router=express.Router();

router.get("/users",protectRoute,getallusers)
router.patch("/update",protectRoute,upload.single("profilePic"),editProfile)

export default router