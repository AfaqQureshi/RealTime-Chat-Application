import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { socket } from "../services/socket";
import ChatWindow from "../components/ChatWindow/ChatWindow";
import Sidebar from "../components/Sidebar/Sidebar";

function Home(){
    const [chatid,setchatid]=useState(null)
    const [selectedUser, setSelectedUser] = useState(null)
    const [onlineUsers, setOnlineUsers] = useState([]) 
    const currentUser = useSelector((state) => state.auth.user);
    useEffect(() => {
        if (currentUser?._id) {
            socket.emit("join", currentUser._id);
        }
    }, [currentUser]);

    useEffect(() => {
        const handleGetOnlineUsers = (users) => {
            setOnlineUsers(users);
        };
        socket.on("get_online_users", handleGetOnlineUsers);
        return () => {
            socket.off("get_online_users", handleGetOnlineUsers);
        };
    }, []); 
    return (
        <div className="flex h-screen w-screen overflow-hidden bg-[#0b141a] text-[#e9edef] font-sans antialiased">
            <div className={`${selectedUser ? "hidden md:block" : "block"} w-full md:w-[30%] md:min-w-[340px] md:max-w-[420px] h-full shrink-0`}>
                <Sidebar 
                    chatid={chatid} 
                    setchatid={setchatid} 
                    selectedUser={selectedUser} 
                    setSelectedUser={setSelectedUser}
                    onlineUsers={onlineUsers} 
                />
            </div>
            <div className={`${selectedUser ? "block" : "hidden md:block"} flex-grow h-full min-w-0`}>
                <ChatWindow 
                    chatid={chatid} 
                    selectedUser={selectedUser}
                    setSelectedUser={setSelectedUser}
                    onlineUsers={onlineUsers}
                />
            </div>
        </div>
    );
}
export default Home