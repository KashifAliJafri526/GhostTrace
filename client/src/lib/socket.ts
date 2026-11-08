
import { io } from "socket.io-client";

const SOCKET_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const socket = io(SOCKET_URL, {
  autoConnect: false,

  // Authenticate the Socket.IO connection using the logged-in user's JWT.
  auth: (callback) => {
    callback({
      token: localStorage.getItem("ghosttrace_token"),
    });
  },

  transports: ["websocket", "polling"],
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
});
