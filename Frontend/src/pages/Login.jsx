import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { setcredentials} from "../features/auth/authSlice.js";
import { Link, useNavigate } from "react-router-dom";
import { BsWhatsapp } from "react-icons/bs";

function Login(){
    const navigate=useNavigate();
    const dispatch = useDispatch();
    const [loading,setloading]=useState(false)
    const [formdata,setformdata]=useState({
       
        email:"",
        password:""
    })
   async  function loginres(){
         try {
            setloading(true)
            const res=await fetch(`http://localhost:3001/api/auth/login`,{
                method:"POST",
                credentials:"include",
                headers:{
                    "content-Type":"application/json"
                },
                body: JSON.stringify(formdata)
            })
            if(res.ok){
                setloading(false)
                const data=await res.json()
            console.log(data)
            dispatch(setcredentials(data.payload));
            navigate('/')

  console.log("Redux Updated");
            }
        } catch (error) {
            console.log(error)
        }
        finally{
            setloading(false)
        }
    }
   
    function handlechange(e){
        setformdata({...formdata,[e.target.name]:e.target.value})
    }
    function handlesubmit(e){
        e.preventDefault()
       loginres()
    }
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#111b21] px-4 text-[#e9edef] font-sans">
            <div className="w-full max-w-md bg-[#222e35] p-8 rounded-lg shadow-2xl border border-[#2a3942]">
                <div className="flex flex-col items-center mb-8">
                    <div className="bg-[#00a884] p-4 rounded-full text-[#111b21] shadow-lg mb-3">
                        <BsWhatsapp className="text-4xl" />
                    </div>
                    <h2 className="text-2xl font-bold tracking-wide">WhatsApp Login</h2>
                    <p className="text-sm text-[#8696a0] mt-1">Sign in to start messaging</p>
                </div>
                
                <form onSubmit={handlesubmit} className="space-y-6">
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
                            className="w-full bg-[#2a3942] text-[#e9edef] px-4 py-3 rounded-md border border-transparent focus:border-[#00a884] focus:outline-none focus:ring-1 focus:ring-[#00a884] transition duration-200 placeholder-[#8696a0]"
                        />
                    </div>
                    
                    <div>
                        <label className="block text-xs font-semibold text-[#8696a0] uppercase tracking-wider mb-2">
                            Password
                        </label>
                        <input 
                            type="password" 
                            name="password" 
                            placeholder="Enter your password"
                            value={formdata.password} 
                            onChange={handlechange}
                            required
                            className="w-full bg-[#2a3942] text-[#e9edef] px-4 py-3 rounded-md border border-transparent focus:border-[#00a884] focus:outline-none focus:ring-1 focus:ring-[#00a884] transition duration-200 placeholder-[#8696a0]"
                        />
                    </div>
                    
                    <button 
                        type="submit"
                        disabled={loading}
                        className="w-full bg-[#00a884] hover:bg-[#008f72] text-[#111b21] font-bold py-3 rounded-md shadow-md transition duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#00a884] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                    >
                        {loading ? (
                            <div className="w-5 h-5 border-2 border-[#111b21] border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                            "SUBMIT"
                        )}
                    </button>
                </form>
                
                <div className="mt-8 text-center text-sm border-t border-[#2a3942] pt-6">
                    <span className="text-[#8696a0]">New to WhatsApp? </span>
                    <Link to="/register" className="text-[#00a884] hover:underline font-semibold transition">
                        Register here
                    </Link>
                </div>
            </div>
        </div>
    );
}
export default Login