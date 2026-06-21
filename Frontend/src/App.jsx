import { useEffect, useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import heroImg from './assets/hero.png'
import './App.css'
import Login from './pages/Login'
import { Route, Router, Routes } from 'react-router-dom'
import Register from './pages/Register'
import Home from './pages/Home'
import { socket } from './services/socket'
import { useSelector } from 'react-redux'
import ProtectedRoute from './utils/ProtectedRoutes'
import PublicRoutes from './utils/PublicRoutes'
import EditProfile from './components/EditProfile'
import Invite from './components/Invite'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

function App() {
   const us = useSelector((state) => state.auth);
  const [count, setCount] = useState(0)
 useEffect(() => {
  if (!us?.user?._id) return;

  socket.connect();

  socket.on("connect", () => {
    console.log("Connected:", socket.id);

    socket.emit("join", us.user._id);
  });

  socket.on("connect_error", (err) => {
    console.log(err.message);
  });

  return () => {
    socket.off("connect");
    socket.off("connect_error");
    socket.disconnect();
  };
}, [us?.user?._id]);
  return (
    <>
    <Routes>
      <Route element={<PublicRoutes/>}> 
           <Route path="/login" element={<Login/>}/>
    <Route path="/register" element={<Register/>}/>
    </Route>

    <Route element={<ProtectedRoute/>}>
          <Route path="/" element={<Home/>}/>
           <Route path="/edit" element={<EditProfile/>}/>
           <Route path="/invite" element={<Invite/>}/>
           <Route path="*" element={<Home/>}/>
          </Route>
 
   
     </Routes>
     <ToastContainer theme="dark" position="bottom-right" />
    </>
  )
}

export default App
