import { useEffect, useState, useRef } from "react";
import { useSelector } from "react-redux";
import { 
  BsSearch, 
  BsThreeDotsVertical, 
  BsEmojiSmile, 
  BsCheck2All, 
  BsSendFill, 
  BsLaptop, 
  BsMic, 
  BsTrash, 
  BsPlayFill, 
  BsPauseFill, 
  BsX,
  BsArrowLeft
} from "react-icons/bs";
import { ImAttachment } from "react-icons/im";
import { IoLockClosed } from "react-icons/io5";
import { socket } from "../../services/socket";
import React from "react";
import { toast } from "react-toastify";
import { Virtuoso } from "react-virtuoso";

function ChatWindow({ chatid, selectedUser, setSelectedUser, onlineUsers }) {
  const [messages, setMessages] = useState([]);
  const [text, settext] = useState("");
  const [isRecipientTyping, setIsRecipientTyping] = useState(false); 
  const currentUser = useSelector((state) => state.auth.user);
  
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showDetailsPanel, setShowDetailsPanel] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  
  const virtuosoRef = useRef(null);
  const [prevChatId, setPrevChatId] = useState(chatid);
  const typingTimeoutRef = useRef(null); 
  const imageInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingIntervalRef = useRef(null);

  const emojis = [
    "😀","😃","😄","😁","😆","😅","😂","🤣","😊","😇","🙂","🙃","😉","😌","😍","🥰","😘","😗","😙","😚","😋","😛","😝","😜","🤪","🤨","🧐","🤓","😎","🤩","🥳","😏","😒","😞","😔","😟","😕","🙁","☹️","😣","😖","😫","😩","🥺","😢","😭","😤","😠","😡","🤬","🤯","😳","🥵","🥶","😱","😨","😰","😥","😓","🤗","🤔","🤭","🤫","🤥","😶","😐","😑","😬","🙄","😯","😦","😧","😮","😲","🥱","😴","🤤","😪","😵","🤐","🥴","🤢","🤮","🤧","😷","🤒","🤕",
    "👋","🤚","🖐️","✋","🖖","👌","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","🖕","👇","☝️","👍","👎","✊","👊","🤛","🤜","👏","🙌","👐","🤲","🤝","🙏","✍️","💅","🤳","💪","❤️","🧡","💛","💚","💙","💜","🖤","🤍","🤎","💔","❤️‍🔥","❤️‍🩹","❣️","💕","💞","💓","💗","💖","💘","💝","💟","✨","🌟","⭐","🎈","🎉"
  ];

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
    setSelectedImage(null);
    setShowEmojiPicker(false);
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

    const handleMessageDeleted = ({ messageId }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === messageId
            ? { ...msg, deleted: true, text: "This message was deleted", fileUrl: "" }
            : msg
        )
      );
    };

    socket.on("receive_message", handleReceiveMessage);
    socket.on("messages_read_receipt", handleReadReceipt);
    socket.on("user_typing", handleUserTyping);
    socket.on("user_stop_typing", handleUserStopTyping);
    socket.on("message_deleted", handleMessageDeleted);

    return () => {
      socket.off("receive_message", handleReceiveMessage);
      socket.off("messages_read_receipt", handleReadReceipt);
      socket.off("user_typing", handleUserTyping);
      socket.off("user_stop_typing", handleUserStopTyping);
      socket.off("message_deleted", handleMessageDeleted);
    };
  }, [chatid, selectedUser, currentUser]);

  useEffect(() => {
    if (chatid !== prevChatId) {
      setPrevChatId(chatid);
    }
  }, [chatid]);

  useEffect(() => {
    if (messages.length > 0) {
      const isNewChat = prevChatId !== chatid;
      if (isNewChat) {
        setPrevChatId(chatid);
        virtuosoRef.current?.scrollToIndex({
          index: messages.length - 1,
          align: "end",
          behavior: "auto"
        });
      } else {
        virtuosoRef.current?.scrollToIndex({
          index: messages.length - 1,
          align: "end",
          behavior: "smooth"
        });
      }
    }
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
        const data = await res.json();
        if (res.ok) {
          settext("");
          if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
          }
          socket.emit("stop_typing", {
            chatId: chatid,
            senderId: currentUser._id,
            receiverId: selectedUser._id
          });
        } else {
          toast.error(data.message || "Failed to send message");
        }
     } catch (error) {
       console.log(error);
       toast.error("Error sending message");
     }
  }

  async function sendImageMessage() {
    if (!selectedImage) return;
    try {
      const formData = new FormData();
      formData.append("chatId", chatid);
      formData.append("file", selectedImage);
      formData.append("messageType", "image");
      if (text.trim() !== "") {
        formData.append("text", text);
      }

      const res = await fetch("http://localhost:3001/message/send", {
        method: "POST",
        credentials: "include",
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        setSelectedImage(null);
        settext("");
      } else {
        toast.error(data.message || "Failed to upload image");
      }
    } catch (err) {
      console.log(err);
      toast.error("Error sending image");
    }
  }

  async function sendAudioMessage(audioBlob) {
    try {
      const formData = new FormData();
      formData.append("chatId", chatid);
      formData.append("file", audioBlob, "voice_message.webm");
      formData.append("messageType", "audio");

      const res = await fetch("http://localhost:3001/message/send", {
        method: "POST",
        credentials: "include",
        body: formData
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.message || "Failed to upload voice message");
      }
    } catch (err) {
      console.log(err);
      toast.error("Error sending voice message");
    }
  }

  async function deleteMessage(messageId) {
    try {
      const res = await fetch(`http://localhost:3001/message/delete/${messageId}`, {
        method: "DELETE",
        credentials: "include"
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message?.text || "Message deleted");
      } else {
        toast.error(data.message || "Failed to delete message");
      }
    } catch (err) {
      console.log(err);
      toast.error("Error deleting message");
    }
  }

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        await sendAudioMessage(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.log(err);
    }
  };

  const stopRecording = (shouldSend = true) => {
    if (mediaRecorderRef.current && isRecording) {
      clearInterval(recordingIntervalRef.current);
      if (!shouldSend) {
        mediaRecorderRef.current.onstop = () => {
          const stream = mediaRecorderRef.current.stream;
          stream.getTracks().forEach((track) => track.stop());
        };
      }
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setRecordingTime(0);
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith("image/")) {
      setSelectedImage(file);
    }
  };

  function handlesubmit(e) {
    if (e) e.preventDefault();
    if (selectedImage) {
      sendImageMessage();
      return;
    }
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

  const formatDuration = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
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
    <div className="flex-grow h-full flex overflow-hidden border-l border-[#222e35]/30">
      <div className="flex-grow h-full bg-[#0b141a] flex flex-col min-w-0 relative">
        <div 
          onClick={() => setShowDetailsPanel(!showDetailsPanel)}
          className="h-[60px] bg-[#202c33] flex items-center justify-between px-4 py-2 shrink-0 border-b border-[#222e35]/20 cursor-pointer hover:bg-[#2a3942]/40 transition"
        >
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedUser(null);
              }}
              className="md:hidden text-[#aebac1] hover:text-[#e9edef] transition cursor-pointer p-1 rounded-full hover:bg-[#2a3942]/60 mr-1"
              title="Back"
            >
              <BsArrowLeft className="text-xl" />
            </button>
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

        <Virtuoso
          ref={virtuosoRef}
          data={messages}
          followOutput="smooth"
          className="flex-grow relative bg-[url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')] bg-repeat bg-opacity-[0.06] bg-[#0b141a] custom-scrollbar"
          style={{ height: "100%", outline: "none" }}
          components={{
            Header: () => <div className="h-6" />,
            Footer: () => (
              <div className="pb-6 px-6">
                {isRecipientTyping && (
                  <div className="flex w-full justify-start animate-fade-in">
                    <div className="bg-[#202c33] text-[#00a884] font-medium px-3 py-1.5 rounded-lg rounded-tl-none text-sm shadow-md flex items-center space-x-1.5">
                      <span className="w-1.5 h-1.5 bg-[#00a884] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                      <span className="w-1.5 h-1.5 bg-[#00a884] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                      <span className="w-1.5 h-1.5 bg-[#00a884] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                    </div>
                  </div>
                )}
              </div>
            )
          }}
          itemContent={(index, msg) => {
            const isOutgoing = (msg.senderId?._id || msg.senderId) === currentUser?._id;
            const isRead = msg.status === "Read";
            
            return (
              <div className="pb-3 px-6 w-full flex select-none">
                <div 
                  className={`flex w-full ${isOutgoing ? "justify-end" : "justify-start"}`}
                >
                  <div 
                    className={`max-w-[65%] px-3 py-1.5 rounded-lg text-sm relative shadow-md flex items-end space-x-2 group ${
                      isOutgoing 
                        ? "bg-[#005c4b] text-[#e9edef] rounded-tr-none" 
                        : "bg-[#202c33] text-[#e9edef] rounded-tl-none"
                    }`}
                  >
                    {msg.deleted ? (
                      <span className="italic text-[#8696a0] flex items-center space-x-1.5 select-none">
                        <span>🚫 This message was deleted</span>
                      </span>
                    ) : (
                      <div className="flex flex-col space-y-1.5 w-full">
                        {msg.messageType === "image" && (
                          <div className="flex flex-col space-y-1">
                            <img 
                              src={msg.fileUrl} 
                              alt="Attachment" 
                              className="max-w-xs max-h-60 rounded object-cover cursor-pointer hover:opacity-90 transition"
                              onClick={() => window.open(msg.fileUrl, '_blank')}
                            />
                            {msg.text && <span className="break-all whitespace-pre-wrap">{msg.text}</span>}
                          </div>
                        )}
                        {msg.messageType === "audio" && (
                          <VoiceMessagePlayer fileUrl={msg.fileUrl} />
                        )}
                        {(!msg.messageType || msg.messageType === "text") && (
                          <span className="break-all whitespace-pre-wrap">{msg.text}</span>
                        )}
                      </div>
                    )}
                    
                    <span className="text-[10px] text-[#8696a0] shrink-0 self-end select-none flex items-center space-x-1">
                      <span>{formatTime(msg.createdAt || new Date())}</span>
                      {isOutgoing && !msg.deleted && (
                        <BsCheck2All className={`text-xs ml-0.5 ${isRead ? "text-[#53bdeb]" : "text-[#8696a0]"}`} />
                      )}
                      {isOutgoing && !msg.deleted && (
                        <button 
                          type="button" 
                          onClick={() => deleteMessage(msg._id)} 
                          className="text-xs text-[#8696a0] hover:text-[#f15c6d] transition ml-1.5 opacity-0 group-hover:opacity-100 cursor-pointer"
                          title="Delete for everyone"
                        >
                          <BsTrash />
                        </button>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            );
          }}
        />

        {selectedImage && (
          <div className="bg-[#222e35] p-3 border-t border-[#222e35] flex items-center space-x-3 shrink-0 justify-between">
            <div className="flex items-center space-x-3">
              <img 
                src={URL.createObjectURL(selectedImage)} 
                alt="Upload preview" 
                className="w-14 h-14 rounded object-cover border border-[#2a3942]" 
              />
              <div>
                <p className="text-xs text-[#8696a0]">Selected image</p>
                <p className="text-sm text-[#e9edef] truncate max-w-[200px]">{selectedImage.name}</p>
              </div>
            </div>
            <button 
              type="button" 
              onClick={() => setSelectedImage(null)} 
              className="px-3 py-1.5 rounded text-sm text-[#8696a0] hover:text-[#e9edef] transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {showEmojiPicker && (
          <div className="absolute bottom-[65px] left-4 bg-[#233138] border border-[#2a3942] rounded-lg shadow-xl p-3 w-[300px] z-50 animate-fade-in">
            <div className="grid grid-cols-8 gap-2 overflow-y-auto max-h-[160px] custom-scrollbar">
              {emojis.map((emoji, index) => (
                <span 
                  key={index} 
                  onClick={() => {
                    settext((prev) => prev + emoji);
                    setShowEmojiPicker(false);
                  }}
                  className="text-2xl cursor-pointer hover:bg-[#2a3942] p-1 rounded transition text-center select-none"
                >
                  {emoji}
                </span>
              ))}
            </div>
          </div>
        )}

        {isRecording ? (
          <div className="h-[62px] bg-[#202c33] flex items-center px-4 py-2.5 space-x-3 shrink-0 justify-between w-full">
            <div className="flex items-center space-x-3 text-[#f15c6d]">
              <span className="w-2.5 h-2.5 bg-[#f15c6d] rounded-full animate-ping"></span>
              <span className="text-sm font-medium text-[#e9edef]">Recording {formatDuration(recordingTime)}</span>
            </div>
            <div className="flex items-center space-x-3">
              <button 
                type="button" 
                onClick={() => stopRecording(false)} 
                className="px-3 py-1.5 rounded text-sm text-[#8696a0] hover:text-[#e9edef] transition cursor-pointer"
              >
                Cancel
              </button>
              <button 
                type="button" 
                onClick={() => stopRecording(true)} 
                className="px-4 py-1.5 bg-[#00a884] text-[#111b21] hover:bg-[#008f72] font-semibold rounded text-sm transition shadow-md cursor-pointer"
              >
                Send
              </button>
            </div>
          </div>
        ) : (
          <form 
            onSubmit={handlesubmit}
            className="h-[62px] bg-[#202c33] flex items-center px-4 py-2.5 space-x-3 shrink-0 relative"
          >
            <div className="flex items-center space-x-4 text-[#aebac1] shrink-0">
              <button 
                type="button" 
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                className="hover:text-[#e9edef] transition cursor-pointer" 
                title="Emojis"
              >
                <BsEmojiSmile className="text-xl" />
              </button>
              <button 
                type="button" 
                onClick={() => imageInputRef.current.click()}
                className="hover:text-[#e9edef] transition cursor-pointer" 
                title="Attach"
              >
                <ImAttachment className="text-lg rotate-45" />
              </button>
              <input 
                type="file" 
                accept="image/*" 
                ref={imageInputRef} 
                onChange={handleImageSelect} 
                className="hidden" 
              />
            </div>

            <input 
              type="text" 
              placeholder="Type a message" 
              value={text} 
              onChange={handleInputChange}
              className="flex-grow bg-[#2a3942] text-sm text-[#e9edef] placeholder-[#8696a0] px-4 py-2.5 rounded-lg focus:outline-none w-full"
            />

            {text.trim() === "" && !selectedImage ? (
              <button 
                type="button"
                onClick={startRecording}
                className="shrink-0 p-2.5 rounded-full flex items-center justify-center transition bg-[#2a3942] text-[#8696a0] hover:text-[#e9edef] shadow-md cursor-pointer"
                title="Record Voice"
              >
                <BsMic className="text-lg" />
              </button>
            ) : (
              <button 
                type="submit"
                className="shrink-0 p-2.5 rounded-full flex items-center justify-center transition bg-[#00a884] text-[#111b21] hover:bg-[#008f72] shadow-md cursor-pointer"
                title="Send"
              >
                <BsSendFill className="text-sm" />
              </button>
            )}
          </form>
        )}
      </div>

      {showDetailsPanel && (
        <div className="w-[300px] shrink-0 bg-[#111b21] border-l border-[#222e35] h-full flex flex-col">
          <div className="h-[60px] bg-[#202c33] flex items-center px-4 space-x-4 border-b border-[#222e35]/20 shrink-0">
            <button 
              onClick={() => setShowDetailsPanel(false)} 
              className="text-[#aebac1] hover:text-[#e9edef] transition cursor-pointer"
            >
              <BsX className="text-2xl" />
            </button>
            <h3 className="font-semibold text-sm text-[#e9edef]">Contact info</h3>
          </div>
          <div className="flex-grow overflow-y-auto p-6 flex flex-col items-center space-y-6">
            <img 
              src={getAvatar(selectedUser)} 
              alt={selectedUser?.username} 
              className="w-36 h-36 rounded-full object-cover border border-[#222e35] shadow-lg"
            />
            <div className="w-full space-y-4">
              <div>
                <p className="text-xs text-[#8696a0] mb-1">Username</p>
                <p className="text-sm font-medium text-[#e9edef]">{selectedUser?.username || "N/A"}</p>
              </div>
              <div className="border-t border-[#222e35]/30 pt-3">
                <p className="text-xs text-[#8696a0] mb-1">Email address</p>
                <p className="text-sm font-medium text-[#e9edef] break-all">{selectedUser?.email || "N/A"}</p>
              </div>
              <div className="border-t border-[#222e35]/30 pt-3">
                <p className="text-xs text-[#8696a0] mb-1">About</p>
                <p className="text-sm font-medium text-[#e9edef] italic">{selectedUser?.about || "No status info"}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function VoiceMessagePlayer({ fileUrl }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => setCurrentTime(audio.currentTime);
    const handleLoadedMetadata = () => setDuration(audio.duration);
    const handleEnded = () => setIsPlaying(false);

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("ended", handleEnded);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("ended", handleEnded);
    };
  }, [fileUrl]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch((e) => console.log(e));
    }
  };

  const formatSecs = (secs) => {
    if (isNaN(secs)) return "0:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <div className="flex items-center space-x-3 py-1.5 px-2 bg-[#1f2c34] rounded-lg min-w-[200px] border border-[#2a3942]/30">
      <audio ref={audioRef} src={fileUrl} preload="metadata" className="hidden" />
      <button 
        type="button" 
        onClick={togglePlay} 
        className="w-8 h-8 rounded-full bg-[#00a884] text-[#111b21] flex items-center justify-center hover:scale-105 transition cursor-pointer"
      >
        {isPlaying ? <BsPauseFill className="text-lg" /> : <BsPlayFill className="text-lg ml-0.5" />}
      </button>
      <div className="flex-1">
        <div className="h-1 bg-[#374248] rounded-full overflow-hidden relative">
          <div 
            className="h-full bg-[#00a884] rounded-full" 
            style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
          ></div>
        </div>
        <div className="flex justify-between items-center mt-1 text-[10px] text-[#8696a0]">
          <span>{formatSecs(currentTime)}</span>
          <span>{formatSecs(duration || 0)}</span>
        </div>
      </div>
    </div>
  );
}

export default React.memo(ChatWindow);