import {createSlice} from "@reduxjs/toolkit"
const storedUser = localStorage.getItem("user");
const initialState={
    user:storedUser?JSON.parse(storedUser):null,
    token:null
}
const authSlice=createSlice({
    name:"auth",
    initialState,
    reducers:{
        setcredentials:(state,action)=>{
            state.user={
                  _id: action.payload._id,
        username: action.payload.username,
        email: action.payload.email,
        profilePic: action.payload.profilePic,
            },
            state.token=action.payload.token
 localStorage.setItem("user", JSON.stringify(state.user));
        },
        logout:(state)=>{
            state.user=null;
            state.token=null
        }
    }
})

export const {setcredentials,logout}=authSlice.actions;
export default authSlice.reducer