import { createContext, useContext, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "./AuthContext";

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token } = useAuth();
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!token) return;
    const s = io({ auth: { token } }); // same origin, proxied by Vite
    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [token]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}

export const useSocket = () => useContext(SocketContext);

// Subscribe to a server event for the lifetime of the component.
export function useSocketEvent(event, handler) {
  const socket = useSocket();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!socket) return;
    const fn = (...args) => ref.current(...args);
    socket.on(event, fn);
    return () => socket.off(event, fn);
  }, [socket, event]);
}

// Join a room (order:<id>, group:<code>) while mounted; re-joins after reconnects.
export function useRoom(room) {
  const socket = useSocket();
  useEffect(() => {
    if (!socket || !room) return;
    const join = () => socket.emit("join", room);
    join();
    socket.on("connect", join);
    return () => {
      socket.off("connect", join);
      socket.emit("leave", room);
    };
  }, [socket, room]);
}
