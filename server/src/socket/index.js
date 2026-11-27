import { Server } from "socket.io";

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: true } });
  return io;
}

export function getIO() {
  return io;
}
