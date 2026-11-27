import { z } from "zod";
import Order from "../models/Order.js";
import Restaurant from "../models/Restaurant.js";
import MenuItem from "../models/MenuItem.js";
import { toPoint } from "../models/common.js";
import { HttpError } from "../middleware/errorHandler.js";
import { roleFor, timestampField } from "../services/orderState.js";
import { refreshEta, estimateForOrder } from "../services/eta.js";
import { offerToDrivers } from "../services/assignment.js";
import { isParticipant } from "../services/access.js";
import { serializeOrder, loadOrder, emitOrderUpdated, ORDER_POPULATE } from "../services/orderView.js";
import { getIO } from "../socket/index.js";

export const DELIVERY_FEE = 30;

export const placeSchema = z.object({
  restaurantId: z.string().min(1),
  items: z.array(z.object({ menuItemId: z.string().min(1), qty: z.coerce.number().int().min(1).max(50) })).min(1).max(50),
  address: z.string().trim().min(3).max(200),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  paymentMethod: z.enum(["COD", "MOCK_ONLINE"]),
});

export const statusSchema = z.object({
  status: z.enum(["ACCEPTED", "PREPARING", "READY", "PICKED_UP", "DELIVERED", "REJECTED", "CANCELLED"]),
  otp: z.string().optional(),
});

// Shared by solo checkout and group checkout. `lines` already carry server-side name/price.
export async function createOrder({ customerId, restaurant, lines, address, lat, lng, paymentMethod, group = null, participants, splits = [] }) {
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const order = new Order({
    customer: customerId,
    restaurant: restaurant._id,
    items: lines,
    subtotal,
    deliveryFee: DELIVERY_FEE,
    total: subtotal + DELIVERY_FEE,
    status: "PLACED",
    paymentMethod,
    isPaid: paymentMethod === "MOCK_ONLINE",
    deliveryAddress: address,
    deliveryLocation: toPoint(lat, lng),
    placedAt: new Date(),
    group,
    participants: participants || [customerId],
    splits,
    deliveryOtp: String(Math.floor(1000 + Math.random() * 9000)),
  });
  order.restaurant = restaurant; // populated for ETA
  const eta = await estimateForOrder(order);
  order.eta = { ...eta, updatedAt: new Date() };
  order.etaAtPlacement = eta.minutes;
  order.restaurant = restaurant._id;
  await order.save();

  const full = await loadOrder(order._id);
  getIO()?.to(`restaurant:${restaurant._id}`).emit("order:new", serializeOrder(full));
  return full;
}

// Price items from the database, never from the client.
export async function priceLines(restaurantId, items, addedBy) {
  const ids = items.map((i) => i.menuItemId);
  const menu = await MenuItem.find({ _id: { $in: ids }, restaurant: restaurantId });
  const byId = new Map(menu.map((m) => [String(m._id), m]));
  return items.map((i) => {
    const m = byId.get(String(i.menuItemId));
    if (!m) throw new HttpError(400, "An item in your cart is not on this menu");
    if (!m.isAvailable) throw new HttpError(400, `${m.name} is currently unavailable`);
    return { menuItem: m._id, name: m.name, price: m.price, qty: i.qty, addedBy: i.addedBy || addedBy };
  });
}

export async function place(req, res) {
  const { restaurantId, items, address, lat, lng, paymentMethod } = req.body;
  const restaurant = await Restaurant.findById(restaurantId);
  if (!restaurant) throw new HttpError(404, "Restaurant not found");
  if (!restaurant.isOpen) throw new HttpError(400, `${restaurant.name} is closed right now`);
  const lines = await priceLines(restaurant._id, items, req.user.id);
  const order = await createOrder({ customerId: req.user.id, restaurant, lines, address, lat, lng, paymentMethod });
  res.status(201).json({ order: serializeOrder(order, req.user) });
}

const ACTIVE = ["PLACED", "ACCEPTED", "PREPARING", "READY", "PICKED_UP"];

export async function mine(req, res) {
  const { id, role } = req.user;
  let filter;
  if (role === "customer") filter = { $or: [{ customer: id }, { participants: id }] };
  else if (role === "driver") filter = { driver: id };
  else {
    const r = await Restaurant.findOne({ owner: id }).select("_id");
    if (!r) throw new HttpError(404, "No restaurant on this account");
    filter = { restaurant: r._id };
  }
  if (req.query.active === "1") filter = { ...filter, status: { $in: ACTIVE } };
  const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(Number(req.query.limit) || 60).populate(ORDER_POPULATE);
  res.json({ orders: orders.map((o) => serializeOrder(o, req.user)) });
}

export async function getOne(req, res) {
  const order = await loadOrder(req.params.id);
  if (!order || !isParticipant(order, req.user)) throw new HttpError(404, "Order not found");
  res.json({ order: serializeOrder(order, req.user) });
}

export async function changeStatus(req, res) {
  const { status, otp } = req.body;
  const order = await Order.findById(req.params.id).populate("restaurant");
  if (!order) throw new HttpError(404, "Order not found");

  const role = roleFor(order.status, status);
  if (!role) throw new HttpError(400, `Can't move an order from ${order.status} to ${status}`);
  if (role !== req.user.role) throw new HttpError(403, `Only the ${role} can do that`);

  const me = String(req.user.id);
  if (role === "customer" && String(order.customer) !== me) throw new HttpError(403, "Only the person who placed the order can cancel it");
  if (role === "restaurant" && String(order.restaurant.owner) !== me) throw new HttpError(403, "Not your restaurant's order");
  if (role === "driver" && String(order.driver) !== me) throw new HttpError(403, "This order is not assigned to you");
  if (status === "DELIVERED" && String(otp || "").trim() !== order.deliveryOtp) throw new HttpError(400, "Wrong OTP. Ask the customer for the 4-digit code.");

  order.status = status;
  order[timestampField[status]] = new Date();
  if (status === "DELIVERED") order.isPaid = true;
  await order.save();
  await refreshEta(order);
  if (status === "READY") await offerToDrivers(order);
  await emitOrderUpdated(order._id);

  const full = await loadOrder(order._id);
  res.json({ order: serializeOrder(full, req.user) });
}
