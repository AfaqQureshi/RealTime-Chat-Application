import User from "../models/User.js"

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