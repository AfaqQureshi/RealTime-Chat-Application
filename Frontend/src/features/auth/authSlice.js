import {createSlice} from "@reduxjs/toolkit"
const initialState={
    user:null,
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

        },
        logout:(state)=>{
            state.user=null;
            state.token=null
        }
    }
})

export const {setcredentials,logout}=authSlice.actions;
export default authSlice.reducer