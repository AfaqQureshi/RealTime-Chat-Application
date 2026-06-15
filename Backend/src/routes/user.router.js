import express from "express"
import protectRoute from "../middleware/auth.middleware.js";
import { getallusers } from "../controllers/users.controller.js";
const router=express.Router();

router.get("/users",protectRoute,getallusers)

export default router