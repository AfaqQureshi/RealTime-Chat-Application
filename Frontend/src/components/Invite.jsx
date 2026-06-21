import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BsArrowLeft, BsSearch, BsCheck2, BsPersonAdd } from "react-icons/bs";
import { socket } from "../services/socket.js";
import { toast } from "react-toastify";

function Invite() {
  const navigate = useNavigate();
  const [invites, setInvites] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchIncomingInvites();

    socket.on("receive_invite", (newInvite) => {
      setInvites((prev) => [newInvite, ...prev]);
    });

    socket.on("invite_accepted", (senderData) => {
      setSearchResults((prev) =>
        prev.map((user) =>
          user._id === senderData._id ? { ...user, inviteStatus: "accepted" } : user
        )
      );
    });

    return () => {
      socket.off("receive_invite");
      socket.off("invite_accepted");
    };
  }, []);

  const fetchIncomingInvites = async () => {
    try {
      const res = await fetch("http://localhost:3001/api/invites/my-invites", {
        method: "GET",
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setInvites(data.payload || []);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    try {
      setLoading(true);
      const res = await fetch(`http://localhost:3001/api/all/search?query=${searchQuery}`, {
        method: "GET",
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.payload || []);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const sendInvite = async (receiverId) => {
    try {
      const res = await fetch("http://localhost:3001/api/invites/send", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ receiverid: receiverId }),
      });
      const data = await res.json();
      if (res.ok) {
        setSearchResults((prev) =>
          prev.map((user) =>
            user._id === receiverId ? { ...user, inviteStatus: "pending_sent" } : user
          )
        );
        toast.success(data.message || "Invite sent successfully");
      } else {
        toast.error(data.message || "Failed to send invite");
      }
    } catch (error) {
      console.error(error);
      toast.error("Error sending invite");
    }
  };

  const respondInvite = async (inviteId, action, senderId) => {
    try {
      const res = await fetch("http://localhost:3001/api/invites/respond", {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ inviteId, action }),
      });
      const data = await res.json();
      if (res.ok) {
        setInvites((prev) => prev.filter((inv) => inv._id !== inviteId));
        setSearchResults((prev) =>
          prev.map((user) =>
            user._id === senderId ? { ...user, inviteStatus: action === "accepted" ? "accepted" : "none" } : user
          )
        );
        toast.success(data.message || `Invite ${action}`);
      } else {
        toast.error(data.message || "Failed to respond to invite");
      }
    } catch (error) {
      console.error(error);
      toast.error("Error responding to invite");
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

  return (
    <div className="min-h-screen bg-[#111b21] text-[#e9edef] flex items-center justify-center p-0 sm:p-4 font-sans">
      <div className="w-full max-w-md h-screen sm:h-auto sm:max-h-[90vh] bg-[#222e35] sm:rounded-lg shadow-2xl border border-[#2a3942]/50 flex flex-col overflow-hidden">
        
        <div className="bg-[#202c33] h-[100px] flex items-end p-5 shrink-0 border-b border-[#2a3942]/40">
          <div className="flex items-center space-x-6 w-full">
            <button 
              onClick={() => navigate("/")} 
              className="text-[#d1d7db] hover:text-white transition cursor-pointer p-1 rounded-full hover:bg-[#202c33]"
            >
              <BsArrowLeft className="text-2xl" />
            </button>
            <h1 className="text-xl font-medium text-[#e9edef]">New Contact / Invites</h1>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          
          {invites.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-xs font-semibold text-[#00a884] uppercase tracking-wider">
                Pending Invites ({invites.length})
              </h2>
              <div className="space-y-2">
                {invites.map((invite) => (
                  <div 
                    key={invite._id} 
                    className="flex items-center justify-between bg-[#202c33] p-3 rounded-lg border border-[#2a3942]/30"
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <img 
                        src={getAvatar(invite.sender)} 
                        alt="Sender" 
                        className="w-10 h-10 rounded-full object-cover border border-[#222e35]"
                      />
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[#e9edef] truncate">
                          {invite.sender?.username}
                        </h3>
                        <p className="text-[11px] text-[#8696a0] truncate">
                          {invite.sender?.email}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 shrink-0">
                      <button 
                        onClick={() => respondInvite(invite._id, "accepted", invite.sender?._id)}
                        className="bg-[#00a884] hover:bg-[#008f72] text-[#111b21] font-bold text-xs px-3 py-1.5 rounded-full transition duration-150 cursor-pointer"
                      >
                        Accept
                      </button>
                      <button 
                        onClick={() => respondInvite(invite._id, "rejected", invite.sender?._id)}
                        className="bg-[#2a3942] hover:bg-[#374955] text-[#e9edef] font-semibold text-xs px-3 py-1.5 rounded-full border border-[#8696a0]/25 transition duration-150 cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <h2 className="text-xs font-semibold text-[#00a884] uppercase tracking-wider">
              Search Users
            </h2>
            <form onSubmit={handleSearch} className="flex items-center space-x-2">
              <div className="bg-[#202c33] flex items-center px-3 py-2 rounded-lg space-x-3 flex-grow">
                <BsSearch className="text-[#8696a0] text-sm shrink-0" />
                <input 
                  type="text" 
                  placeholder="Enter username or email" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-transparent text-sm text-[#e9edef] placeholder-[#8696a0] w-full focus:outline-none"
                />
              </div>
              <button 
                type="submit"
                className="bg-[#00a884] hover:bg-[#008f72] text-[#111b21] p-2.5 rounded-lg transition cursor-pointer"
              >
                <BsSearch className="text-sm font-bold" />
              </button>
            </form>
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="flex justify-center py-6">
                <div className="w-6 h-6 border-2 border-[#00a884] border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : searchResults.length > 0 ? (
              <div className="divide-y divide-[#222e35]/50">
                {searchResults.map((user) => (
                  <div key={user._id} className="flex items-center justify-between py-3">
                    <div className="flex items-center space-x-3 min-w-0">
                      <img 
                        src={getAvatar(user)} 
                        alt="User" 
                        className="w-11 h-11 rounded-full object-cover border border-[#222e35]"
                      />
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[#e9edef] truncate">
                          {user.username}
                        </h3>
                        <p className="text-xs text-[#8696a0] truncate">
                          {user.email}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 pl-2">
                      {user.inviteStatus === "accepted" && (
                        <span className="text-xs text-[#8696a0] flex items-center space-x-1 font-medium">
                          <BsCheck2 className="text-[#00a884] text-base" />
                          <span>Connected</span>
                        </span>
                      )}

                      {user.inviteStatus === "pending_sent" && (
                        <span className="text-xs text-[#8696a0] italic">
                          Pending...
                        </span>
                      )}

                      {user.inviteStatus === "pending_received" && (
                        <button 
                          onClick={() => respondInvite(user.inviteId, "accepted", user._id)}
                          className="bg-[#00a884] hover:bg-[#008f72] text-[#111b21] font-bold text-xs px-3 py-1.5 rounded-full transition duration-150 cursor-pointer"
                        >
                          Accept
                        </button>
                      )}

                      {user.inviteStatus === "none" && (
                        <button 
                          onClick={() => sendInvite(user._id)}
                          className="bg-[#2a3942] hover:bg-[#374955] text-[#e9edef] font-semibold text-xs px-3 py-1.5 rounded-full border border-[#8696a0]/25 transition duration-150 cursor-pointer flex items-center space-x-1"
                        >
                          <BsPersonAdd className="text-sm" />
                          <span>Invite</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              searchQuery && (
                <div className="text-center text-[#8696a0] text-xs py-8">
                  No users found
                </div>
              )
            )}
          </div>

        </div>
      </div>
    </div>
  );
}

export default Invite;