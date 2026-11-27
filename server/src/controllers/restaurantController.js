import { z } from "zod";
import Restaurant from "../models/Restaurant.js";
import MenuItem from "../models/MenuItem.js";
import Order from "../models/Order.js";
import { fromPoint, toPoint } from "../models/common.js";
import { HttpError } from "../middleware/errorHandler.js";
import { estimateForRestaurant, prepMedian } from "../services/eta.js";
import { CUISINES } from "../services/search/vocab.js";
import { DEMO_CENTER } from "../utils/geo.js";

export const pointFromQuery = (q) => {
  const lat = Number(q.lat);
  const lng = Number(q.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && (lat || lng) ? { lat, lng } : DEMO_CENTER;
};

export const restaurantJSON = (r) => {
  const o = r.toObject ? r.toObject() : { ...r };
  return { ...o, id: String(o._id), position: fromPoint(o.location) };
};

export async function nearby(req, res) {
  const pt = pointFromQuery(req.query);
  const radiusKm = Math.min(Number(req.query.radiusKm) || 8, 30);
  const restaurants = await Restaurant.find({
    location: { $near: { $geometry: { type: "Point", coordinates: [pt.lng, pt.lat] }, $maxDistance: radiusKm * 1000 } },
  });
  const out = await Promise.all(
    restaurants.map(async (r) => {
      const eta = await estimateForRestaurant(r, pt);
      return { ...restaurantJSON(r), etaMinutes: eta.minutes, eta };
    })
  );
  out.sort((a, b) => Number(b.isOpen) - Number(a.isOpen));
  res.json({ restaurants: out, location: pt });
}

export async function getOne(req, res) {
  const r = await Restaurant.findById(req.params.id);
  if (!r) throw new HttpError(404, "Restaurant not found");
  const pt = pointFromQuery(req.query);
  const [menu, eta] = await Promise.all([
    MenuItem.find({ restaurant: r._id, isAvailable: true }).sort({ price: 1 }),
    estimateForRestaurant(r, pt),
  ]);
  res.json({ restaurant: { ...restaurantJSON(r), etaMinutes: eta.minutes, eta }, menu });
}

export async function getMine(req, res) {
  const r = await Restaurant.findOne({ owner: req.user.id });
  if (!r) throw new HttpError(404, "No restaurant on this account");
  const menu = await MenuItem.find({ restaurant: r._id }).sort({ createdAt: 1 });
  res.json({ restaurant: restaurantJSON(r), menu });
}

export const updateMineSchema = z.object({
  isOpen: z.boolean().optional(),
  name: z.string().trim().min(2).max(80).optional(),
  cuisine: z.enum(CUISINES).optional(),
  address: z.string().max(200).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

export async function updateMine(req, res) {
  const { lat, lng, ...rest } = req.body;
  const update = { ...rest };
  if (lat != null && lng != null) update.location = toPoint(lat, lng);
  const r = await Restaurant.findOneAndUpdate({ owner: req.user.id }, update, { new: true });
  if (!r) throw new HttpError(404, "No restaurant on this account");
  res.json({ restaurant: restaurantJSON(r) });
}

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export async function stats(req, res) {
  const r = await Restaurant.findOne({ owner: req.user.id });
  if (!r) throw new HttpError(404, "No restaurant on this account");

  const today = startOfToday();
  const todayOrders = await Order.find({ restaurant: r._id, placedAt: { $gte: today }, status: { $nin: ["REJECTED", "CANCELLED"] } }).lean();
  const revenue = todayOrders.reduce((s, o) => s + o.subtotal, 0);

  const since = new Date(Date.now() - 14 * 24 * 3600 * 1000);
  const recent = await Order.find({ restaurant: r._id, placedAt: { $gte: since }, status: { $nin: ["REJECTED", "CANCELLED"] } }).lean();
  const counts = new Map();
  for (const o of recent) for (const i of o.items) {
    const c = counts.get(i.name) || { name: i.name, qty: 0, revenue: 0 };
    c.qty += i.qty;
    c.revenue += i.qty * i.price;
    counts.set(i.name, c);
  }
  const topItems = [...counts.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);

  // last 7 days of orders, oldest first
  const daily = [];
  for (let d = 6; d >= 0; d--) {
    const start = new Date(today.getTime() - d * 86400000);
    const end = new Date(start.getTime() + 86400000);
    const os = recent.filter((o) => o.placedAt >= start && o.placedAt < end);
    daily.push({ date: start.toISOString().slice(0, 10), orders: os.length, revenue: os.reduce((s, o) => s + o.subtotal, 0) });
  }

  const delivered = await Order.find({ restaurant: r._id, status: "DELIVERED", etaAtPlacement: { $ne: null } })
    .sort({ deliveredAt: -1 })
    .limit(50)
    .lean();
  const errors = delivered.map((o) => (o.deliveredAt - o.placedAt) / 60000 - o.etaAtPlacement);
  const within = errors.filter((e) => Math.abs(e) <= 5).length;
  const prep = await prepMedian(r);
  const active = await Order.countDocuments({ restaurant: r._id, status: { $in: ["PLACED", "ACCEPTED", "PREPARING", "READY", "PICKED_UP"] } });

  res.json({
    restaurant: restaurantJSON(r),
    today: { orders: todayOrders.length, revenue },
    active,
    topItems,
    daily,
    prepMedian: Math.round(prep.value * 10) / 10,
    prepSamples: prep.samples,
    etaAccuracy: {
      samples: delivered.length,
      withinPct: delivered.length ? Math.round((within / delivered.length) * 100) : null,
      avgErrorMin: delivered.length ? Math.round((errors.reduce((s, e) => s + Math.abs(e), 0) / errors.length) * 10) / 10 : null,
    },
  });
}
