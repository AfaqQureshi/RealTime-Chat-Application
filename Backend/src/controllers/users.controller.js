import User from "../models/User.js";
import Invite from "../models/Invite.js";
import { uploadToCloudinary } from "../utils/cloudinary.js";
import { getCache, setCache, delCache } from "../config/redis.js";

export const getallusers = async (req, res) => {
    try {
        const userId = req.user._id.toString();
        const cacheKey = `friends:${userId}`;

        const cached = await getCache(cacheKey);
        if (cached) {
            return res.status(200).json({
                message: "Friends fetched successfully",
                payload: cached
            });
        }

        const invites = await Invite.find({
            $or: [
                { sender: userId, status: "accepted" },
                { receiver: userId, status: "accepted" }
            ]
        }).lean();

        const friendIds = invites.map(invite => 
            invite.sender.toString() === userId ? invite.receiver : invite.sender
        );

        const friends = await User.find({ _id: { $in: friendIds } }).select("-password").lean();

        await setCache(cacheKey, friends, 300);

        return res.status(200).json({
            message: "Friends fetched successfully",
            payload: friends
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            message: "Server error"
        });
    }
};

export const editProfile = async (req, res) => {
    try {
        const { email, username, about } = req.body;
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const updateData = {
            username,
            about
        };

        if (req.file) {
            const cloudinaryUrl = await uploadToCloudinary(req.file.path);
            if (cloudinaryUrl) {
                updateData.profilePic = cloudinaryUrl;
            }
        }

        const updatedUser = await User.findByIdAndUpdate(
            user._id,
            updateData,
            { new: true }
        ).lean();

        await delCache(`user:${user._id.toString()}`);

        return res.status(200).json({
            message: "User updated successfully",
            payload: updatedUser
        });

    } catch (err) {
        console.error(err);
        return res.status(500).json({
            message: "Internal server error"
        });
    }
};

export const searchuser = async (req, res) => {
    try {
        const { query } = req.query;
        const currentUserId = req.user._id;

        if (!query) {
            return res.status(400).json({
                success: false,
                message: "Query is required"
            });
        }

        const users = await User.find({
            $or: [
                { username: { $regex: query, $options: "i" } },
                { email: { $regex: query, $options: "i" } }
            ],
            _id: { $ne: currentUserId }
        }).select("-password").lean();

        const usersWithStatus = await Promise.all(
            users.map(async (u) => {
                const invite = await Invite.findOne({
                    $or: [
                        { sender: currentUserId, receiver: u._id },
                        { sender: u._id, receiver: currentUserId }
                    ]
                }).lean();

                let status = "none";
                if (invite) {
                    if (invite.status === "accepted") {
                        status = "accepted";
                    } else if (invite.status === "pending") {
                        status = invite.sender.toString() === currentUserId.toString() ? "pending_sent" : "pending_received";
                    }
                }

                return {
                    ...u,
                    inviteStatus: status,
                    inviteId: invite ? invite._id : null
                };
            })
        );

        return res.status(200).json({
            success: true,
            message: "Users found",
            payload: usersWithStatus
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};