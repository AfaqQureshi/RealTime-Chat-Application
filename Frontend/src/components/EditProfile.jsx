import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BsArrowLeft, BsCameraFill, BsPencil, BsCheck2 } from "react-icons/bs";
import { toast } from "react-toastify";

function EditProfile() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user"));

  const [edit, setEdit] = useState({
    username: user?.username || "",
    email: user?.email || "",
    about: user?.about || "Available",
  });
  const [profilePic, setProfilePic] = useState(user?.profilePic || "");

  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);

  const [editName, setEditName] = useState(false);
  const [editAbout, setEditAbout] = useState(false);

  const isModified = edit.username !== (user?.username || "") || 
                     edit.about !== (user?.about || "Available") || 
                     file !== null;

  function handleChange(e) {
    const { name, value } = e.target;
    setEdit((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  function handleFileChange(e) {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setPreview(URL.createObjectURL(selectedFile));
    }
  }

  const getAvatar = (profilePicUrl) => {
    if (!profilePicUrl) {
      return `https://api.dicebear.com/7.x/initials/svg?seed=${edit.username || 'User'}`;
    }
    if (profilePicUrl.startsWith("http://") || profilePicUrl.startsWith("https://")) {
      return profilePicUrl;
    }
    return `http://localhost:3001/${profilePicUrl}`;
  };

  async function editUser() {
    try {
      setLoading(true);
      const data = new FormData();
      data.append("email", edit.email);
      data.append("username", edit.username);
      data.append("about", edit.about);
      if (file) {
        data.append("profilePic", file);
      }

      const res = await fetch("http://localhost:3001/api/all/update", {
        method: "PATCH",
        credentials: "include",
        body: data,
      });

      const result = await res.json();

      if (res.ok) {
        localStorage.setItem("user", JSON.stringify(result.payload));
        
        setEdit({
          username: result.payload.username || "",
          email: result.payload.email || "",
          about: result.payload.about || "Available",
        });
        setProfilePic(result.payload.profilePic || "");
        setFile(null);
        setPreview(null);
        setEditName(false);
        setEditAbout(false);
        toast.success(result.message || "Profile updated successfully!");
      } else {
        toast.error(result.message || "Failed to update profile");
      }
    } catch (error) {
      console.error(error);
      toast.error("An error occurred while saving changes.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#111b21] text-[#e9edef] flex items-center justify-center p-0 sm:p-4 font-sans">
      <div className="w-full max-w-md h-screen sm:h-auto sm:max-h-[90vh] bg-[#222e35] sm:rounded-lg shadow-2xl border border-[#2a3942]/50 flex flex-col overflow-hidden">
        
        {/* WhatsApp-Style Header */}
        <div className="bg-[#202c33] h-[100px] flex items-end p-5 shrink-0 border-b border-[#2a3942]/40">
          <div className="flex items-center space-x-6 w-full">
            <button 
              onClick={() => navigate("/")} 
              className="text-[#d1d7db] hover:text-white transition cursor-pointer p-1 rounded-full hover:bg-[#202c33]"
            >
              <BsArrowLeft className="text-2xl" />
            </button>
            <h1 className="text-xl font-medium text-[#e9edef]">Profile</h1>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          
          {/* Circular Profile Picture with Upload Overlay */}
          <div className="flex flex-col items-center">
            <div className="relative group w-36 h-36 rounded-full overflow-hidden border-2 border-[#202c33] shadow-md cursor-pointer">
              <img
                src={preview || getAvatar(profilePic)}
                alt="Profile"
                className="w-full h-full object-cover group-hover:opacity-60 transition duration-300"
              />
              <label className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition duration-300 cursor-pointer text-[#e9edef] text-center p-2">
                <BsCameraFill className="text-2xl mb-1" />
                <span className="text-[10px] font-semibold uppercase tracking-wider">Change Profile Photo</span>
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>
            {file && (
              <span className="text-xs text-[#00a884] mt-2 animate-pulse font-medium">
                New photo selected (Click Save Changes below)
              </span>
            )}
          </div>

          {/* Name Section */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#00a884] uppercase tracking-wider">
              Your Name
            </label>
            <div className="flex items-center justify-between border-b border-[#2a3942] py-2 focus-within:border-[#00a884] transition duration-200">
              {editName ? (
                <input
                  type="text"
                  name="username"
                  value={edit.username}
                  onChange={handleChange}
                  autoFocus
                  required
                  className="w-full bg-transparent outline-none border-none text-base text-[#e9edef]"
                />
              ) : (
                <span className="text-base text-[#e9edef]">{edit.username}</span>
              )}
              <button 
                onClick={() => setEditName(!editName)}
                className="text-[#8696a0] hover:text-[#d1d7db] transition cursor-pointer p-1"
              >
                {editName ? <BsCheck2 className="text-lg text-[#00a884]" /> : <BsPencil className="text-sm" />}
              </button>
            </div>
            <p className="text-[11.5px] text-[#8696a0] leading-relaxed">
              This is not your username or pin. This name will be visible to your WhatsApp contacts.
            </p>
          </div>

          {/* About Section */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#00a884] uppercase tracking-wider">
              About
            </label>
            <div className="flex items-center justify-between border-b border-[#2a3942] py-2 focus-within:border-[#00a884] transition duration-200">
              {editAbout ? (
                <input
                  type="text"
                  name="about"
                  value={edit.about}
                  onChange={handleChange}
                  autoFocus
                  className="w-full bg-transparent outline-none border-none text-base text-[#e9edef]"
                />
              ) : (
                <span className="text-base text-[#e9edef]">{edit.about}</span>
              )}
              <button 
                onClick={() => setEditAbout(!editAbout)}
                className="text-[#8696a0] hover:text-[#d1d7db] transition cursor-pointer p-1"
              >
                {editAbout ? <BsCheck2 className="text-lg text-[#00a884]" /> : <BsPencil className="text-sm" />}
              </button>
            </div>
          </div>

          {/* Read-Only Email Section */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#00a884] uppercase tracking-wider">
              Email
            </label>
            <div className="border-b border-[#2a3942]/40 py-2">
              <span className="text-base text-[#8696a0] cursor-not-allowed select-none">{edit.email}</span>
            </div>
          </div>

        </div>

        {/* Action Button Container */}
        <div className="p-5 bg-[#1f2c34] shrink-0 flex items-center justify-center space-x-3 border-t border-[#2a3942]/30">
          {isModified ? (
            <>
              <button
                type="button"
                onClick={() => {
                  // Revert changes
                  setEdit({
                    username: user?.username || "",
                    email: user?.email || "",
                    about: user?.about || "Available",
                  });
                  setFile(null);
                  setPreview(null);
                  setEditName(false);
                  setEditAbout(false);
                }}
                className="flex-1 bg-transparent hover:bg-[#202c33] text-[#8696a0] hover:text-[#d1d7db] font-semibold py-3 px-6 rounded-full border border-[#8696a0]/25 transition duration-200 cursor-pointer text-sm text-center uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={editUser}
                disabled={loading}
                className="flex-1 bg-[#00a884] hover:bg-[#008f72] active:scale-95 text-[#111b21] font-bold py-3 px-6 rounded-full shadow-lg transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer text-sm tracking-wider uppercase"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-[#111b21] border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  "Save Changes"
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => navigate("/")}
              className="w-full bg-[#202c33] hover:bg-[#374248] text-[#e9edef] font-bold py-3 px-6 rounded-full shadow-lg transition duration-200 flex items-center justify-center cursor-pointer text-sm tracking-wider uppercase"
            >
              Back to Chats
            </button>
          )}
        </div>

      </div>
    </div>
  );
}

export default EditProfile;