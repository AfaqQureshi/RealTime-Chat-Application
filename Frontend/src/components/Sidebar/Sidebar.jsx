import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { BsThreeDotsVertical, BsChatLeftTextFill, BsSearch } from "react-icons/bs";
import { MdDonutLarge } from "react-icons/md";
import { FcInvite } from "react-icons/fc";
import React from "react";
import { Link, useNavigate } from "react-router-dom";
import Invite from "../Invite.jsx";
import { socket } from "../../services/socket.js";

function Sidebar({chatid,setchatid, selectedUser, setSelectedUser, onlineUsers}){
    const [model,openmodel]=useState(false)
    const [data,setdata]=useState([])
    const [chats, setChats] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [showInviteDrawer, setShowInviteDrawer] = useState(false);
    const currentUser = useSelector((state) => state.auth.user);

    async function fetchusers() {
        try {
            const res = await fetch(`http://localhost:3001/api/all/users`, {
                method: "GET",
                credentials: "include",
                headers: {
                    "content-Type": "application/json"
                }
            });
            if (res.ok) {
                const data = await res.json();
                setdata(data.payload);
            }
        } catch (error) {
            console.log(error);
        }
    }

    async function fetchChats() {
        try {
            const res = await fetch("http://localhost:3001/chat/get/chats", {
                method: "GET",
                credentials: "include"
            });
            if (res.ok) {
                const chatData = await res.json();
                setChats(chatData.chats || []);
            }
        } catch (error) {
            console.log(error);
        }
    }

    useEffect(() => {
        fetchusers();
        fetchChats();

        socket.on("invite_accepted", () => {
            fetchusers();
        });

        const handleNewMessage = () => {
            fetchChats();
        };

        const handleMessageDeleted = () => {
            fetchChats();
        };

        socket.on("receive_message", handleNewMessage);
        socket.on("message_deleted", handleMessageDeleted);

        return () => {
            socket.off("invite_accepted");
            socket.off("receive_message", handleNewMessage);
            socket.off("message_deleted", handleMessageDeleted);
        };
    }, []);

    useEffect(() => {
        if (!selectedUser) return;

        const createChat = async () => {
            try {
                const res = await fetch(
                    "http://localhost:3001/chat/create/chat",
                    {
                        method: "POST",
                        credentials: "include",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            receiverid: selectedUser._id,
                        })
                    }
                );

                const data = await res.json();
                setchatid(data.chat._id);
                fetchChats();
            } catch (error) {
                console.log(error);
            }
        };

        createChat();
    }, [selectedUser]);

    const filteredUsers = data?.filter(u => 
        u.username?.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];

    const sortedFriends = useMemo(() => {
        return [...filteredUsers].sort((a, b) => {
            const chatA = chats.find(c => c.participants.some(p => p._id === a._id));
            const chatB = chats.find(c => c.participants.some(p => p._id === b._id));
            const timeA = chatA ? new Date(chatA.updatedAt).getTime() : 0;
            const timeB = chatB ? new Date(chatB.updatedAt).getTime() : 0;
            return timeB - timeA;
        });
    }, [filteredUsers, chats]);

    const getFriendLastMessage = (friendId) => {
        const chat = chats.find(c => c.participants.some(p => p._id === friendId));
        return chat ? chat.lastMessage : "Click to start chatting";
    };
 

  const getAvatar = (userObj) => {
      if (!userObj?.profilePic) {
          return `https://api.dicebear.com/7.x/initials/svg?seed=${userObj?.username || 'User'}`;
      }
      if (userObj.profilePic.startsWith("http://") || userObj.profilePic.startsWith("https://")) {
          return userObj.profilePic;
      }
      return `http://localhost:3001/${userObj.profilePic}`;
  };
    const navigate = useNavigate();
  const logouthandler = () => {
    localStorage.removeItem("user");
    navigate("/login");
  };
  return (
      <div className="w-full h-full bg-[#111b21] border-r border-[#222e35] flex flex-col select-none shrink-0">
         
          <div className="h-[60px] bg-[#202c33] flex items-center justify-between px-4 py-2 shrink-0">
              <div className="flex items-center space-x-3">
                  <img 
                      src={getAvatar(currentUser)} 
                      alt="Profile" 
                      className="w-10 h-10 rounded-full object-cover border border-[#222e35]"
                  />
                  <span className="font-semibold text-sm text-[#e9edef] hidden sm:inline truncate max-w-[120px]">
                      {currentUser?.username || "Me"}
                  </span>
              </div>
              
              <div className="flex items-center space-x-5 text-[#aebac1]">
                  <button  onClick={()=>navigate("/invite")} className="hover:text-[#e9edef] transition cursor-pointer" title="Invites">
                      <FcInvite  className="text-xl" />
                  </button>
                 
                  <div className="relative">
                      <button 
                          onClick={() => openmodel(!model)} 
                          className="hover:text-[#e9edef] transition cursor-pointer p-1.5 rounded-full hover:bg-[#374248]/50 flex items-center justify-center" 
                          title="Menu"
                      >
                          <BsThreeDotsVertical className="text-lg" />
                      </button>
                      
                      {model && (
                          <>
                              {/* Backdrop to close menu when clicking outside */}
                              <div className="fixed inset-0 z-40" onClick={() => openmodel(false)}></div>
                              
                              {/* Dropdown Menu */}
                              <div className="absolute right-0 mt-2 w-48 bg-[#233138] rounded-md shadow-lg py-2 z-50 border border-[#2a3942] animate-fade-in-down">
                                  <button 
                                      onClick={() => {
                                          openmodel(false);
                                          navigate("/edit");
                                      }} 
                                      className="w-full text-left px-6 py-2.5 text-sm text-[#d1d7db] hover:bg-[#182229] transition-colors cursor-pointer"
                                  >
                                      Edit Profile
                                  </button>
                                  <button 
                                      onClick={() => {
                                          openmodel(false);
                                          logouthandler();
                                      }} 
                                      className="w-full text-left px-6 py-2.5 text-sm text-[#d1d7db] hover:bg-[#182229] transition-colors cursor-pointer"
                                  >
                                      Logout
                                  </button>
                              </div>
                          </>
                      )}
                  </div>
              </div>
          </div>

          {/* Search Bar Container */}
          <div className="bg-[#111b21] p-2 border-b border-[#222e35]/50 shrink-0">
              <div className="bg-[#202c33] flex items-center px-3 py-1.5 rounded-lg space-x-3">
                  <BsSearch className="text-[#8696a0] text-sm shrink-0" />
                  <input 
                      type="text" 
                      placeholder="Search or start new chat" 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-transparent text-sm text-[#e9edef] placeholder-[#8696a0] w-full focus:outline-none"
                  />
              </div>
          </div>

          {/* Users List */}
          <div className="flex-grow overflow-y-auto divide-y divide-[#222e35]/10">
              {sortedFriends.length === 0 ? (
                  <div className="text-center text-[#8696a0] text-sm py-8 px-4">
                      No users found
                  </div>
              ) : (
                  sortedFriends.map((val, idx) => {
                      const isSelected = selectedUser?._id === val._id;
                      const isOnline = onlineUsers?.includes(val._id);
                      if(val._id ==currentUser._id)return <div></div>
                      return (
                          <div 
                              key={idx}
                              onClick={() => setSelectedUser(val)}
                              className={`flex items-center px-3 py-3 cursor-pointer transition-all duration-150 ${
                                  isSelected ? "bg-[#2a3942]" : "hover:bg-[#202c33]"
                              }`}
                          >
                              {/* Avatar with Online indicator dot */}
                              <div className="relative mr-4 shrink-0">
                                  <img 
                                      src={getAvatar(val)} 
                                      alt={val?.username} 
                                      className="w-12 h-12 rounded-full object-cover border border-[#222e35]"
                                  />
                                  {isOnline && (
                                      <span className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 bg-[#00a884] border-2 border-[#111b21] rounded-full"></span>
                                  )}
                              </div>
                              
                              <div className="flex-1 min-w-0 pb-1">
                                  <div className="flex justify-between items-baseline mb-1">
                                      <h3 className="font-medium text-[#e9edef] truncate text-[15px]">
                                          {val?.username}
                                      </h3>
                                      <span className={`text-[11px] ${isOnline ? "text-[#00a884] font-medium" : "text-[#8696a0]"}`}>
                                          {isOnline ? "Online" : "Offline"}
                                      </span>
                                  </div>
                                  <p className="text-sm text-[#8696a0] truncate">
                                      {getFriendLastMessage(val._id)}
                                  </p>
                              </div>
                          </div>
                      );
                  })
              )}
          </div>
      </div>
  );
}
export default React.memo(Sidebar)