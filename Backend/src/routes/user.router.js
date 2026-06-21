import express from "express"
import protectRoute from "../middleware/auth.middleware.js";
import { editProfile, getallusers, searchuser } from "../controllers/users.controller.js";
import { upload } from "../middleware/multer.js";
const router=express.Router();

router.get("/users",protectRoute,getallusers)
router.patch("/update",protectRoute,upload.single("profilePic"),editProfile)
router.get("/search",protectRoute,searchuser)

export default router