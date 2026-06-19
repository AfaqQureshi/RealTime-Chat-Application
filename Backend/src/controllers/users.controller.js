import User from "../models/User.js"
import { uploadToCloudinary } from "../utils/cloudinary.js";

export const getallusers=async (req,res)=>{
    try {
        const user=await User.find({})
        return res.status(200).json({
            message:"all user fetched",
            payload:user
        })
    } catch (error) {
        console.log(error)
    }
}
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
        );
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