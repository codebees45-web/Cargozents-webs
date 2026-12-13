import { io } from "socket.io-client";
import { getSocketUrl } from "./api";

const socket = io(getSocketUrl(), {
  transports: ["websocket"],
  autoConnect: false,
  auth: (cb) => {
    cb({ token: localStorage.getItem("loadshare_token") || "" });
  },
});

export default socket;