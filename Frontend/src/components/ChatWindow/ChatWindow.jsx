import { useEffect, useState, useRef } from "react";
import { useSelector } from "react-redux";
import { BsSearch, BsThreeDotsVertical, BsEmojiSmile, BsCheck2All, BsSendFill, BsLaptop } from "react-icons/bs";
import { ImAttachment } from "react-icons/im";
import { IoLockClosed } from "react-icons/io5";
import { socket } from "../../services/socket";
import React from "react";
function ChatWindow({ chatid, selectedUser, onlineUsers }) {
  const [messages, setMessages] = useState([]);
  const [text, settext] = useState("");
  const [isRecipientTyping, setIsRecipientTyping] = useState(false); 
  const currentUser = useSelector((state) => state.auth.user);
  
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null); 

  async function fetchmessages() {
    try {
      const res = await fetch(
        `http://localhost:3001/message/get/${chatid}`,
        {
          method: "GET",
          credentials: "include",
        }
      );
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages); 
      }
    } catch (error) {
      console.log(error);
    }
  }

  useEffect(() => {
    if (!chatid) return;
    fetchmessages();
    if (selectedUser?._id && currentUser?._id) {
      socket.emit("mark_as_read", {
        chatId: chatid,
        readerId: currentUser._id,
        senderId: selectedUser._id
      });
    }
  }, [chatid, selectedUser]);
  useEffect(() => {
    if (!chatid) return;

    const handleReceiveMessage = (newMsg) => {
      if (newMsg.chatId === chatid) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === newMsg._id)) return prev;
          return [...prev, newMsg];
        });

        if (selectedUser?._id && currentUser?._id) {
          socket.emit("mark_as_read", {
            chatId: chatid,
            readerId: currentUser._id,
            senderId: selectedUser._id
          });
        }
      }
    };

    const handleReadReceipt = ({ chatId }) => {
      if (chatId === chatid) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.senderId?._id === currentUser?._id || msg.senderId === currentUser?._id
              ? { ...msg, status: "Read" }
              : msg
          )
        );
      }
    };

    const handleUserTyping = ({ chatId, senderId }) => {
      if (chatId === chatid && senderId === selectedUser?._id) {
        setIsRecipientTyping(true);
      }
    };

    const handleUserStopTyping = ({ chatId, senderId }) => {
      if (chatId === chatid && senderId === selectedUser?._id) {
        setIsRecipientTyping(false);
      }
    };

    socket.on("receive_message", handleReceiveMessage);
    socket.on("messages_read_receipt", handleReadReceipt);
    socket.on("user_typing", handleUserTyping);
    socket.on("user_stop_typing", handleUserStopTyping);

    return () => {
      socket.off("receive_message", handleReceiveMessage);
      socket.off("messages_read_receipt", handleReadReceipt);
      socket.off("user_typing", handleUserTyping);
      socket.off("user_stop_typing", handleUserStopTyping);
    };
  }, [chatid, selectedUser, currentUser]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendmessage() {
     try {
        const res = await fetch(`http://localhost:3001/message/send`, {
          method: "POST",
          headers: {
            "content-Type":"application/json"
          },
          credentials: "include",
          body: JSON.stringify({
            chatId: chatid,
            text
          })
        });
        if (res.ok) {
          const data = await res.json();
          setMessages((prev) => [...prev, data.message]);
          settext("");
          if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
          }
          socket.emit("stop_typing", {
            chatId: chatid,
            senderId: currentUser._id,
            receiverId: selectedUser._id
          });
        }
     } catch (error) {
       console.log(error);
     }
  }

  function handlesubmit(e) {
    if (e) e.preventDefault();
    if (text.trim() === "") return;
    sendmessage();
  }

  const handleInputChange = (e) => {
    settext(e.target.value);

    if (!chatid || !selectedUser?._id || !currentUser?._id) return;

    if (e.target.value.trim() !== "") {
      socket.emit("typing", {
        chatId: chatid,
        senderId: currentUser._id,
        receiverId: selectedUser._id
      });

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        socket.emit("stop_typing", {
          chatId: chatid,
          senderId: currentUser._id,
          receiverId: selectedUser._id
        });
      }, 2000);
    } else {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      socket.emit("stop_typing", {
        chatId: chatid,
        senderId: currentUser._id,
        receiverId: selectedUser._id
      });
    }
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

  const formatTime = (dateStr) => {
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return "";
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return "";
    }
  };

  const isOnline = onlineUsers?.includes(selectedUser?._id); 

  if (!chatid) {
    return (
      <div className="flex-grow h-full bg-[#222e35] flex flex-col items-center justify-center text-[#e9edef] border-l border-[#222e35]/30 select-none">
        <div className="flex flex-col items-center text-center max-w-md px-6">
          <div className="text-[#8696a0] mb-6">
            <BsLaptop className="text-9xl" />
          </div>
          <h1 className="text-3xl font-light text-[#e9edef] mb-3">WhatsApp Web</h1>
          <p className="text-sm text-[#8696a0] leading-relaxed mb-10">
            Send and receive messages without keeping your phone online.<br/>
            Use WhatsApp on up to 4 companion devices and 1 phone at the same time.
          </p>
          <div className="flex items-center space-x-1.5 text-xs text-[#8696a0] mt-auto">
            <IoLockClosed className="text-xs" />
            <span>End-to-end encrypted</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-grow h-full bg-[#0b141a] flex flex-col border-l border-[#222e35]/30">
      {/* Header */}
      <div className="h-[60px] bg-[#202c33] flex items-center justify-between px-4 py-2 shrink-0 border-b border-[#222e35]/20">
        <div className="flex items-center space-x-3 cursor-pointer">
          <img 
            src={getAvatar(selectedUser)} 
            alt={selectedUser?.username} 
            className="w-10 h-10 rounded-full object-cover border border-[#222e35]"
          />
          <div>
            <h2 className="font-semibold text-sm text-[#e9edef]">
              {selectedUser?.username || "Chat"}
            </h2>
            <span className={`text-[11px] block ${
              isRecipientTyping 
                ? "text-[#00a884] font-medium" 
                : isOnline 
                  ? "text-[#00a884]" 
                  : "text-[#8696a0]"
            }`}>
              {isRecipientTyping ? "typing..." : isOnline ? "online" : "offline"}
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-5 text-[#aebac1]">
          <button className="hover:text-[#e9edef] transition cursor-pointer" title="Search messages">
            <BsSearch className="text-sm" />
          </button>
          <button className="hover:text-[#e9edef] transition cursor-pointer" title="Menu">
            <BsThreeDotsVertical className="text-lg" />
          </button>
        </div>
      </div>

      <div className="flex-grow overflow-y-auto p-6 space-y-3 relative bg-[url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')] bg-repeat bg-opacity-[0.06] bg-[#0b141a]">
        {messages.map((msg) => {
          const isOutgoing = (msg.senderId?._id || msg.senderId) === currentUser?._id;
          const isRead = msg.status === "Read";
          
          return (
            <div 
              key={msg._id} 
              className={`flex w-full ${isOutgoing ? "justify-end" : "justify-start"}`}
            >
              <div 
                className={`max-w-[65%] px-3 py-1.5 rounded-lg text-sm relative shadow-md flex items-end space-x-2 ${
                  isOutgoing 
                    ? "bg-[#005c4b] text-[#e9edef] rounded-tr-none" 
                    : "bg-[#202c33] text-[#e9edef] rounded-tl-none"
                }`}
              >
                <span className="break-all whitespace-pre-wrap">{msg.text}</span>
                <span className="text-[10px] text-[#8696a0] shrink-0 self-end select-none flex items-center space-x-1">
                  <span>{formatTime(msg.createdAt || new Date())}</span>
                  {isOutgoing && (
                    <BsCheck2All className={`text-xs ml-0.5 ${isRead ? "text-[#53bdeb]" : "text-[#8696a0]"}`} />
                  )}
                </span>
              </div>
            </div>
          );
        })}
        
        {isRecipientTyping && (
          <div className="flex w-full justify-start animate-fade-in">
            <div className="bg-[#202c33] text-[#00a884] font-medium px-3 py-1.5 rounded-lg rounded-tl-none text-sm shadow-md flex items-center space-x-1.5">
              <span className="w-1.5 h-1.5 bg-[#00a884] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
              <span className="w-1.5 h-1.5 bg-[#00a884] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
              <span className="w-1.5 h-1.5 bg-[#00a884] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
      <form 
        onSubmit={handlesubmit}
        className="h-[62px] bg-[#202c33] flex items-center px-4 py-2.5 space-x-3 shrink-0"
      >
        <div className="flex items-center space-x-4 text-[#aebac1] shrink-0">
          <button type="button" className="hover:text-[#e9edef] transition cursor-pointer" title="Emojis">
            <BsEmojiSmile className="text-xl" />
          </button>
          <button type="button" className="hover:text-[#e9edef] transition cursor-pointer" title="Attach">
            <ImAttachment className="text-lg rotate-45" />
          </button>
        </div>

        <input 
          type="text" 
          placeholder="Type a message" 
          value={text} 
          onChange={handleInputChange} // Uses new handler with typing emissions
          className="flex-grow bg-[#2a3942] text-sm text-[#e9edef] placeholder-[#8696a0] px-4 py-2.5 rounded-lg focus:outline-none w-full"
        />

        <button 
          type="submit"
          disabled={!text.trim()}
          className={`shrink-0 p-2.5 rounded-full flex items-center justify-center transition ${
            text.trim() 
              ? "bg-[#00a884] text-[#111b21] hover:bg-[#008f72] shadow-md cursor-pointer" 
              : "text-[#8696a0] cursor-not-allowed"
          }`}
          title="Send"
        >
          <BsSendFill className="text-sm" />
        </button>
      </form>
    </div>
  );
}

export default React.memo(ChatWindow);