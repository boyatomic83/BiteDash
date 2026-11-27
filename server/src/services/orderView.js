import Order from "../models/Order.js";
import { fromPoint } from "../models/common.js";
import { getIO } from "../socket/index.js";

export const ORDER_POPULATE = [
  { path: "restaurant", select: "name cuisine address location owner image" },
  { path: "driver", select: "name location" },
  { path: "customer", select: "name" },
];

// Plain JSON for the client. The delivery OTP is only included for customers on the order.
export function serializeOrder(order, viewer = null) {
  const o = order.toObject ? order.toObject() : { ...order };
  const isCustomer =
    viewer?.role === "customer" &&
    (String(o.customer?._id || o.customer) === String(viewer.id) ||
      (o.participants || []).some((p) => String(p) === String(viewer.id)));
  if (!isCustomer) delete o.deliveryOtp;
  o.id = String(o._id);
  if (o.restaurant?.location) o.restaurant.position = fromPoint(o.restaurant.location);
  if (o.driver?.location) o.driver.position = fromPoint(o.driver.location);
  o.deliveryPosition = fromPoint(o.deliveryLocation);
  return o;
}

export async function loadOrder(id) {
  return Order.findById(id).populate(ORDER_POPULATE);
}

// Broadcast the latest order (without OTP) to the order room and the restaurant room.
export async function emitOrderUpdated(orderId) {
  const io = getIO();
  if (!io) return;
  const order = await loadOrder(orderId);
  if (!order) return;
  const payload = serializeOrder(order);
  io.to(`order:${order._id}`).to(`restaurant:${order.restaurant._id}`).emit("order:updated", payload);
  // Customers' personal rooms too, so order lists update without joining the order room.
  const people = new Set([String(order.customer._id), ...(order.participants || []).map(String)]);
  for (const p of people) io.to(`user:${p}`).emit("order:updated", payload);
  return order;
}
