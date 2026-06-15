import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BsWhatsapp } from "react-icons/bs";

function Register(){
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

    const data = new FormData();

    data.append("username", formdata.username);
    data.append("email", formdata.email);
    data.append("password", formdata.password);

    if (formdata.profilePic) {
      data.append("profilePic", formdata.profilePic);
    }

    const res = await fetch(
      "http://localhost:3001/api/auth/register",
      {
        method: "POST",
        credentials: "include",
        body: data,
      }
    );

    const result = await res.json();
    console.log(result);
  } catch (error) {
    console.log(error);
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
                
                <form onSubmit={handlesubmit} className="space-y-5">
                    <div>
                        <label className="block text-xs font-semibold text-[#8696a0] uppercase tracking-wider mb-2">
                            Username
                        </label>
                        <input 
                            type="text" 
                            name="username" 
                            placeholder="Choose a username"
                            value={formdata.username} 
                            onChange={handlechange}
                            required
                            className="w-full bg-[#2a3942] text-[#e9edef] px-4 py-2.5 rounded-md border border-transparent focus:border-[#00a884] focus:outline-none focus:ring-1 focus:ring-[#00a884] transition duration-200 placeholder-[#8696a0]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-[#8696a0] uppercase tracking-wider mb-2">
                            Email Address
                        </label>
                        <input 
                            type="email" 
                            name="email" 
                            placeholder="Enter your email"
                            value={formdata.email} 
                            onChange={handlechange}
                            required
                            className="w-full bg-[#2a3942] text-[#e9edef] px-4 py-2.5 rounded-md border border-transparent focus:border-[#00a884] focus:outline-none focus:ring-1 focus:ring-[#00a884] transition duration-200 placeholder-[#8696a0]"
                        />
                    </div>
                    
                    <div>
                        <label className="block text-xs font-semibold text-[#8696a0] uppercase tracking-wider mb-2">
                            Password
                        </label>
                        <input 
                            type="password" 
                            name="password" 
                            placeholder="Create a password"
                            value={formdata.password} 
                            onChange={handlechange}
                            required
                            className="w-full bg-[#2a3942] text-[#e9edef] px-4 py-2.5 rounded-md border border-transparent focus:border-[#00a884] focus:outline-none focus:ring-1 focus:ring-[#00a884] transition duration-200 placeholder-[#8696a0]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-[#8696a0] uppercase tracking-wider mb-2">
                            Profile Picture (Optional)
                        </label>
                        <div className="flex items-center space-x-3 bg-[#2a3942] p-2 rounded-md border border-transparent hover:border-[#2a3942]/80 transition">
                            <label className="cursor-pointer bg-[#202c33] hover:bg-[#111b21] text-xs font-bold text-[#e9edef] px-3 py-2 rounded border border-[#8696a0]/25 transition duration-200 uppercase tracking-wider">
                                Choose File
                                <input 
                                    type="file" 
                                    name="profilePic" 
                                    onChange={handlechange}
                                    className="hidden"
                                />
                            </label>
                            <span className="text-xs text-[#8696a0] truncate flex-1">
                                {formdata.profilePic ? formdata.profilePic.name : "No file chosen"}
                            </span>
                        </div>
                    </div>
                    
                    <button 
                        type="submit"
                        disabled={loading}
                        className="w-full bg-[#00a884] hover:bg-[#008f72] text-[#111b21] font-bold py-3 rounded-md shadow-md transition duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#00a884] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center mt-6"
                    >
                        {loading ? (
                            <div className="w-5 h-5 border-2 border-[#111b21] border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                            "SUBMIT"
                        )}
                    </button>
                </form>
                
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