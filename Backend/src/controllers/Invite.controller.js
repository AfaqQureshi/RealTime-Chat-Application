import Invite from "../models/Invite.js";
import { delCache } from "../config/redis.js";

export const Inviteuser = async (req, res) => {
    try {
        const { receiverid } = req.body;
        const meri_id = req.user._id;

        if (receiverid.toString() === meri_id.toString()) {
            return res.status(400).json({
                success: false,
                message: "You cannot invite yourself"
            });
        }

        const exists = await Invite.findOne({
            $or: [
                { sender: meri_id, receiver: receiverid },
                { sender: receiverid, receiver: meri_id }
            ]
        });

        if (exists) {
            return res.status(400).json({
                success: false,
                message: "Invite already exists"
            });
        }

        const invite = await Invite.create({
            sender: meri_id,
            receiver: receiverid,
            status: "pending"
        });

        const onlineUsers = req.onlineUsers;
        const io = req.io;
        if (onlineUsers && io) {
            const receiverSocketId = onlineUsers.get(receiverid.toString());
            if (receiverSocketId) {
                io.to(receiverSocketId).emit("receive_invite", {
                    inviteId: invite._id,
                    sender: {
                        _id: req.user._id,
                        username: req.user.username,
                        profilePic: req.user.profilePic
                    }
                });
            }
        }

        return res.status(201).json({
            success: true,
            message: "Request sent"
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};

export const getmyinvites = async (req, res) => {
    try {
        const myinvites = await Invite.find({
            receiver: req.user._id,
            status: "pending"
        }).populate("sender", "username email profilePic");

        return res.status(200).json({
            success: true,
            payload: myinvites
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};

export const respondToInvite = async (req, res) => {
    try {
        const { inviteId, action } = req.body;
        const invite = await Invite.findById(inviteId);

        if (!invite) {
            return res.status(404).json({
                success: false,
                message: "Invite not found"
            });
        }

        if (invite.receiver.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized"
            });
        }

        if (action === "accepted") {
            invite.status = "accepted";
            await invite.save();

            const senderId = invite.sender.toString();
            const receiverId = invite.receiver.toString();
            await delCache(`friends:${senderId}`, `friends:${receiverId}`);

            const onlineUsers = req.onlineUsers;
            const io = req.io;
            if (onlineUsers && io) {
                const senderSocketId = onlineUsers.get(senderId);
                if (senderSocketId) {
                    io.to(senderSocketId).emit("invite_accepted", {
                        _id: req.user._id,
                        username: req.user.username,
                        profilePic: req.user.profilePic
                    });
                }
            }

            return res.status(200).json({
                success: true,
                message: "Invite accepted",
                payload: invite
            });
        } else {
            await Invite.findByIdAndDelete(inviteId);
            return res.status(200).json({
                success: true,
                message: "Invite declined"
            });
        }
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};