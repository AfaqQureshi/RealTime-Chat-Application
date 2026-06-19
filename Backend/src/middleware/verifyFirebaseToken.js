import { firebaseAuth } from "../config/firebaseAdmin.js";

const verifyFirebaseToken = async (req, res, next) => {
  try {
    const header = req.headers.authorization;

    if (!header?.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Unauthorized",
      });
    }

    const token = header.split(" ")[1];

    const decoded = await firebaseAuth.verifyIdToken(token);

    req.firebaseUser = decoded;

    next();
  } catch (error) {
    console.error("Firebase token verification error:", error);
    return res.status(401).json({
      message: "Invalid token",
    });
  }
};

export default verifyFirebaseToken;