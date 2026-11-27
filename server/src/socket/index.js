import { Server } from "socket.io";
import { verifyToken } from "../middleware/auth.js";
import Restaurant from "../models/Restaurant.js";
import Order from "../models/Order.js";
import GroupCart from "../models/GroupCart.js";
import User from "../models/User.js";
import { isParticipant } from "../services/access.js";

let io = null;

export const getIO = () => io;

// Throttle state for driver location updates, per order.
const lastSaved = new Map(); // driverId -> ts
const lastEta = new Map(); // orderId -> ts

export function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: true } });

  io.use((socket, next) => {
    try {
      socket.user = verifyToken(socket.handshake.auth?.token);
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", async (socket) => {
    const { id, role } = socket.user;
    socket.join(`user:${id}`);
    if (role === "restaurant") {
      const r = await Restaurant.findOne({ owner: id }).select("_id");
      if (r) {
        socket.restaurantId = r._id.toString();
        socket.join(`restaurant:${socket.restaurantId}`);
      }
    }
    if (role === "driver") {
      const u = await User.findById(id).select("isOnline");
      if (u?.isOnline) socket.join("drivers");
    }

    socket.on("join", async (room) => {
      if (typeof room !== "string") return;
      try {
        if (room.startsWith("order:")) {
          const order = await Order.findById(room.slice(6)).populate("restaurant", "owner");
          if (order && isParticipant(order, socket.user)) socket.join(room);
        } else if (room.startsWith("group:")) {
          const code = room.slice(6).toUpperCase();
          const group = await GroupCart.findOne({ code }).select("members");
          if (group?.members.some((m) => m.user.toString() === id)) socket.join(`group:${code}`);
        } else if (room === "drivers" && role === "driver") {
          socket.join(room);
        }
      } catch {
        /* bad id - ignore */
      }
    });

    socket.on("leave", (room) => typeof room === "string" && socket.leave(room));

    socket.on("driver:location", async (payload) => {
      if (role !== "driver" || !payload) return;
      const { orderId, lat, lng } = payload;
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      try {
        const now = Date.now();
        if (now - (lastSaved.get(id) || 0) > 10_000) {
          lastSaved.set(id, now);
          await User.updateOne({ _id: id }, { location: { type: "Point", coordinates: [lng, lat] } });
        }
        if (!orderId) return;
        const order = await Order.findById(orderId);
        if (!order || order.driver?.toString() !== id) return;
        if (!["READY", "PICKED_UP"].includes(order.status)) return;
        io.to(`order:${orderId}`).emit("driver:location", { lat, lng });
        if (now - (lastEta.get(orderId) || 0) > 15_000) {
          lastEta.set(orderId, now);
          const { refreshEta } = await import("../services/eta.js");
          await refreshEta(order, { lat, lng });
        }
      } catch (err) {
        console.error("[socket] driver:location", err.message);
      }
    });
  });

  return io;
}
