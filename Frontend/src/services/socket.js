// src/socket.js
import { io } from "socket.io-client";
export const socket = io("http://localhost:3001", {
  autoConnect: true,
  withCredentials: true,
});