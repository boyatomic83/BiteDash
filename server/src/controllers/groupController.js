import { z } from "zod";
import { customAlphabet } from "nanoid";
import GroupCart from "../models/GroupCart.js";
import Restaurant from "../models/Restaurant.js";
import MenuItem from "../models/MenuItem.js";
import { HttpError } from "../middleware/errorHandler.js";
import { getIO } from "../socket/index.js";
import { createOrder, priceLines, DELIVERY_FEE } from "./orderController.js";
import { serializeOrder } from "../services/orderView.js";

const newCode = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6);
const MAX_MEMBERS = 10;

export const createSchema = z.object({ restaurantId: z.string().min(1) });
export const addSchema = z.object({ menuItemId: z.string().min(1), qty: z.coerce.number().int().min(1).max(20).default(1) });
export const qtySchema = z.object({ qty: z.coerce.number().int().min(0).max(20) });
export const checkoutSchema = z.object({
  address: z.string().trim().min(3).max(200),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  paymentMethod: z.enum(["COD", "MOCK_ONLINE"]),
});

const isMember = (g, userId) => g.members.some((m) => String(m.user) === String(userId));
const isHost = (g, userId) => String(g.host) === String(userId);

export function serializeGroup(g) {
  const o = g.toObject();
  return {
    code: o.code,
    host: String(o.host),
    restaurant: o.restaurant?._id ? { id: String(o.restaurant._id), name: o.restaurant.name, cuisine: o.restaurant.cuisine, isOpen: o.restaurant.isOpen } : { id: String(o.restaurant) },
    members: o.members.map((m) => ({ user: String(m.user), name: m.name, joinedAt: m.joinedAt })),
    items: o.items.map((i) => ({ ...i, _id: String(i._id), menuItem: String(i.menuItem), addedBy: String(i.addedBy) })),
    status: o.status,
    order: o.order ? String(o.order) : null,
    expiresAt: o.expiresAt,
    subtotal: o.items.reduce((s, i) => s + i.price * i.qty, 0),
    deliveryFee: DELIVERY_FEE,
  };
}

async function load(code) {
  const g = await GroupCart.findOne({ code: String(code).toUpperCase() }).populate("restaurant", "name cuisine isOpen location");
  if (!g) throw new HttpError(404, "Group cart not found. Check the link.");
  if (["OPEN", "LOCKED"].includes(g.status) && g.expiresAt < new Date()) {
    g.status = "CANCELLED";
    await g.save();
  }
  return g;
}

function broadcast(g) {
  getIO()?.to(`group:${g.code}`).emit("group:updated", serializeGroup(g));
}

async function loadAsMember(req) {
  const g = await load(req.params.code);
  if (!isMember(g, req.user.id)) throw new HttpError(403, "Join this group first");
  return g;
}

const requireOpen = (g) => {
  if (g.status === "LOCKED") throw new HttpError(409, "The host is checking out, the cart is locked");
  if (g.status !== "OPEN") throw new HttpError(409, `This group cart is ${g.status.toLowerCase()}`);
};

export async function create(req, res) {
  const restaurant = await Restaurant.findById(req.body.restaurantId);
  if (!restaurant) throw new HttpError(404, "Restaurant not found");
  if (!restaurant.isOpen) throw new HttpError(400, `${restaurant.name} is closed right now`);
  let code;
  for (let i = 0; i < 5; i++) {
    code = newCode();
    if (!(await GroupCart.exists({ code }))) break;
  }
  const g = await GroupCart.create({
    code,
    host: req.user.id,
    restaurant: restaurant._id,
    members: [{ user: req.user.id, name: req.user.name, joinedAt: new Date() }],
  });
  res.status(201).json({ code: g.code });
}

export async function view(req, res) {
  const g = await load(req.params.code);
  if (!isMember(g, req.user.id)) {
    if (g.status !== "OPEN") throw new HttpError(409, `This group cart is ${g.status === "LOCKED" ? "locked for checkout" : g.status.toLowerCase()}`);
    if (g.members.length >= MAX_MEMBERS) throw new HttpError(409, "This group is full (10 people max)");
    g.members.push({ user: req.user.id, name: req.user.name, joinedAt: new Date() });
    await g.save();
    broadcast(g);
  }
  res.json({ group: serializeGroup(g) });
}

export async function addItem(req, res) {
  const g = await loadAsMember(req);
  requireOpen(g);
  const m = await MenuItem.findOne({ _id: req.body.menuItemId, restaurant: g.restaurant._id });
  if (!m) throw new HttpError(400, "That item is not on this menu");
  if (!m.isAvailable) throw new HttpError(400, `${m.name} is currently unavailable`);
  const mine = g.items.find((i) => String(i.menuItem) === String(m._id) && String(i.addedBy) === req.user.id);
  if (mine) mine.qty = Math.min(20, mine.qty + req.body.qty);
  else g.items.push({ menuItem: m._id, name: m.name, price: m.price, isVeg: m.isVeg, qty: req.body.qty, addedBy: req.user.id, addedByName: req.user.name });
  await g.save();
  broadcast(g);
  res.status(201).json({ group: serializeGroup(g) });
}

function ownItem(g, req) {
  const item = g.items.id(req.params.itemId);
  if (!item) throw new HttpError(404, "Item not found in this cart");
  if (String(item.addedBy) !== req.user.id) throw new HttpError(403, "You can only change your own items");
  return item;
}

export async function updateItem(req, res) {
  const g = await loadAsMember(req);
  requireOpen(g);
  const item = ownItem(g, req);
  if (req.body.qty === 0) item.deleteOne();
  else item.qty = req.body.qty;
  await g.save();
  broadcast(g);
  res.json({ group: serializeGroup(g) });
}

export async function removeItem(req, res) {
  const g = await loadAsMember(req);
  requireOpen(g);
  ownItem(g, req).deleteOne();
  await g.save();
  broadcast(g);
  res.json({ group: serializeGroup(g) });
}

export const lock = (locked) => async (req, res) => {
  const g = await loadAsMember(req);
  if (!isHost(g, req.user.id)) throw new HttpError(403, "Only the host can do that");
  if (locked && g.status !== "OPEN") throw new HttpError(409, "Cart is not open");
  if (!locked && g.status !== "LOCKED") throw new HttpError(409, "Cart is not locked");
  g.status = locked ? "LOCKED" : "OPEN";
  await g.save();
  broadcast(g);
  res.json({ group: serializeGroup(g) });
};

// Each member pays their own items + an equal share of the delivery fee. Rounding remainder goes to the host.
export function computeSplits(lines, members, hostId, fee = DELIVERY_FEE) {
  const payers = members.filter((m) => lines.some((l) => String(l.addedBy) === String(m.user)));
  if (!payers.length) return [];
  const share = Math.round(fee / payers.length);
  const splits = payers.map((m) => ({
    user: m.user,
    name: m.name,
    amount: lines.filter((l) => String(l.addedBy) === String(m.user)).reduce((s, l) => s + l.price * l.qty, 0) + share,
  }));
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0) + fee;
  const diff = total - splits.reduce((s, x) => s + x.amount, 0);
  const target = splits.find((s) => String(s.user) === String(hostId)) || splits[0];
  target.amount += diff;
  return splits;
}

export async function checkout(req, res) {
  const g = await loadAsMember(req);
  if (!isHost(g, req.user.id)) throw new HttpError(403, "Only the host can check out");
  if (!["OPEN", "LOCKED"].includes(g.status)) throw new HttpError(409, `This group cart is ${g.status.toLowerCase()}`);
  if (!g.items.length) throw new HttpError(400, "The cart is empty");
  const restaurant = await Restaurant.findById(g.restaurant._id);
  if (!restaurant.isOpen) throw new HttpError(400, `${restaurant.name} is closed right now`);

  // Re-price from the menu; keep who added what.
  const lines = await priceLines(
    restaurant._id,
    g.items.map((i) => ({ menuItemId: i.menuItem, qty: i.qty, addedBy: i.addedBy })),
    req.user.id
  );
  const splits = computeSplits(lines, g.members, g.host);
  const { address, lat, lng, paymentMethod } = req.body;
  const order = await createOrder({
    customerId: g.host,
    restaurant,
    lines,
    address,
    lat,
    lng,
    paymentMethod,
    group: g._id,
    participants: g.members.map((m) => m.user),
    splits,
  });

  g.status = "ORDERED";
  g.order = order._id;
  await g.save();
  broadcast(g);
  getIO()?.to(`group:${g.code}`).emit("group:ordered", { orderId: String(order._id) });
  res.status(201).json({ order: serializeOrder(order, req.user) });
}

export async function leave(req, res) {
  const g = await loadAsMember(req);
  if (!["OPEN", "LOCKED"].includes(g.status)) throw new HttpError(409, "This group has already ordered");
  if (isHost(g, req.user.id)) {
    g.status = "CANCELLED";
  } else {
    g.members = g.members.filter((m) => String(m.user) !== req.user.id);
    g.items = g.items.filter((i) => String(i.addedBy) !== req.user.id);
  }
  await g.save();
  broadcast(g);
  res.json({ ok: true, cancelled: g.status === "CANCELLED" });
}
