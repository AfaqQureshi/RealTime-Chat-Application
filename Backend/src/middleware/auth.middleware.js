import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { getCache, setCache } from "../config/redis.js";

const protectRoute = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const cookieToken = req.cookies?.token;
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.split(" ")[1]
      : cookieToken;

    if (!token) {
      return res.status(401).json({
        message: "Unauthorized - No token provided",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.userId || decoded.userid || decoded.id;

    if (!userId) {
      return res.status(401).json({
        message: "Unauthorized - Invalid token payload",
      });
    }

    const cacheKey = `user:${userId}`;
    let user = await getCache(cacheKey);

    if (!user) {
      user = await User.findById(userId).select("-password").lean();
      if (user) {
        await setCache(cacheKey, user, 600);
      }
    }

    if (!user) {
      return res.status(401).json({
        message: "Unauthorized - User not found",
      });
    }

    req.user = user;

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Unauthorized - Invalid token",
    });
  }
};

export default protectRoute;