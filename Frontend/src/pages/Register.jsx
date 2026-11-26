import { API_URL } from "../config/api.js";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BsWhatsapp } from "react-icons/bs";
import { createUserWithEmailAndPassword, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "../config/firebase.js";
import { useDispatch } from "react-redux";
import { setcredentials } from "../features/auth/authSlice.js";
import { FcGoogle } from "react-icons/fc";

function Register(){
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const [loading,setloading]=useState(false)
    const [formdata,setformdata]=useState({
        username:"",
        email:"",
        password:"",
        profilePic:""
    })
  async function Registerres() {
  try {
    setloading(true);
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      formdata.email,
      formdata.password
    );
    const firebaseToken = await userCredential.user.getIdToken();
    const data = new FormData();
    data.append("username", formdata.username);
    if (formdata.profilePic) {
      data.append("profilePic", formdata.profilePic);
    }

    const res = await fetch(
      `${API_URL}/api/auth/firebase`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          Authorization: `Bearer ${firebaseToken}`,
        },
        body: data,
      }
    );

    const result = await res.json();
    
    if (!res.ok) {
      throw new Error(result.message || "Failed to register");
    }
    dispatch(setcredentials(result.payload));
    navigate("/");
  } catch (error) {
    console.error(error);
    alert(error.message);
  } finally {
    setloading(false);
  }
}

  async function handleGoogleSignIn() {
    try {
      setloading(true);
      const provider = new GoogleAuthProvider();
      const userCredential = await signInWithPopup(auth, provider);
      const firebaseToken = await userCredential.user.getIdToken();

      const res = await fetch(
        `${API_URL}/api/auth/firebase`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            Authorization: `Bearer ${firebaseToken}`,
          },
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to sign up with Google");
      }

      dispatch(setcredentials(data.payload));
      navigate("/");
    } catch (error) {
      console.error(error);
      alert(error.message);
    } finally {
      setloading(false);
    }
  }
   
    function handlechange(e){
        if(e.target.name=="profilePic"){
             setformdata({...formdata,[e.target.name]:e.target.files[0]})
        }
        else
        setformdata({...formdata,[e.target.name]:e.target.value})
    }
    function handlesubmit(e){
        e.preventDefault()
       Registerres()
    }
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#111b21] px-4 py-8 text-[#e9edef] font-sans">
            <div className="w-full max-w-md bg-[#222e35] p-8 rounded-lg shadow-2xl border border-[#2a3942]">
                <div className="flex flex-col items-center mb-8">
                    <div className="bg-[#00a884] p-4 rounded-full text-[#111b21] shadow-lg mb-3">
                        <BsWhatsapp className="text-4xl" />
                    </div>
                    <h2 className="text-2xl font-bold tracking-wide">Create Account</h2>
                    <p className="text-sm text-[#8696a0] mt-1">Join WhatsApp to start chatting</p>
                </div>
                
               
                <div className="flex flex-col items-center mt-6 space-y-4">
                  
                    
                    <button 
                        type="button"
                        onClick={handleGoogleSignIn}
                        className="w-full bg-[#2a3942] hover:bg-[#374955] text-[#e9edef] font-semibold py-3 px-4 rounded-md border border-[#8696a0]/20 hover:border-[#8696a0]/40 transition duration-200 flex items-center justify-center space-x-3 cursor-pointer shadow-md"
                    >
                        <FcGoogle className="text-2xl" />
                        <span>Continue with Google</span>
                    </button>
                </div>
                
                <div className="mt-6 text-center text-sm border-t border-[#2a3942] pt-5">
                    <span className="text-[#8696a0]">Already have an account? </span>
                    <Link to="/login" className="text-[#00a884] hover:underline font-semibold transition">
                        Login here
                    </Link>
                </div>
            </div>
        </div>
    );
}
export default Register