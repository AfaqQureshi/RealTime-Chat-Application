import User from "../models/User.js";
import bcrypt from "bcryptjs"
import generatetoken from "../utils/generatetoken.js";
import { uploadToCloudinary } from "../utils/cloudinary.js";
export const register=async (req,res)=>{
    try {
        const {username,email,password}=req.body;
        if(!username || !email || !password){
            return res.status(400).json({
                success:false,
                message:"Please provide all details"
            })
        }
        const {profilePic}=req.file?.path||null
        const existinguser=await User.findOne({email})
        if(existinguser){
              return res.status(400).json({
                success:false,
                message:"User already exists, go to login"
            })
        }
        const hashedpassword=await bcrypt.hash(password,10)
       const user= await User.create({
            username,
            email,
            password:hashedpassword,
            profilePic:profilePic
        })
        const token=generatetoken(user?._id)
        return res.status(201).json({
            success:true,
            message:"User registered successfully",
           payload: {
   _id: user._id,
   username: user.username,
   email: user.email,
   profilePic: user.profilePic,
   token
}
        })

    } catch (error) {
      console.log(error)
        if(error.name === "ValidationError"){
   return res.status(400).json({
      success:false,
      message:error.message
   });
}
        return res.status(400).json({
            success:false,
            message:"Server error"
        })
    }
}

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and password",
      });
    }
    const existingUser = await User.findOne({ email }).select("+password");;

    if (!existingUser) {
      return res.status(404).json({
        success: false,
        message: "User not found. Please register first.",
      });
    }
    const isMatch = await bcrypt.compare(
      password,
      existingUser.password
    );

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }
    const token = generatetoken(existingUser._id);
res.cookie("token", token, {
  httpOnly: true,
  secure: false, 
  sameSite: "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000
});
    return res.status(200).json({
      success: true,
      message: "Logged in successfully",
      payload: {
        _id: existingUser._id,
        username: existingUser.username,
        email: existingUser.email,
        profilePic: existingUser.profilePic,
        token,
      },
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
export const firebaseAuth = async (req, res) => {
  try {
    const { uid, email, picture, name } = req.firebaseUser;
    const { username } = req.body || {};

    let profilePic = picture || "";
    if (req.file) {
      const cloudinaryUrl = await uploadToCloudinary(req.file.path);
      if (cloudinaryUrl) {
        profilePic = cloudinaryUrl;
      }
    }

    let user = await User.findOne({
      firebaseUid: uid,
    });

    if (!user) {
      user = await User.findOne({ email });
      if (user) {
        user.firebaseUid = uid;
        await user.save();
      }
    }
    if (!user) {
// User originally signed up using email/password.
// Later signs in with Firebase using the same email.
// Instead of creating a duplicate account, we connect the Firebase UID to the existing user.
      let baseUsername = username || name || email.split("@")[0];
      let uniqueUsername = baseUsername;
      let suffix = 1;
      while (await User.findOne({ username: uniqueUsername })) {
        uniqueUsername = `${baseUsername}${suffix}`;
        suffix++;
      }

      user = await User.create({
        firebaseUid: uid,
        email,
        username: uniqueUsername,
        profilePic: profilePic,
      });
    }

    const token = generatetoken(user._id);

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json({
      success: true,
      payload: {
        _id: user._id,
        username: user.username,
        email: user.email,
        profilePic: user.profilePic,
        token,
      },
    });
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};