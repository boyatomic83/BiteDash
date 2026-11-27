import Order from "../models/Order.js";
import User from "../models/User.js";
import { fromPoint } from "../models/common.js";
import { haversineKm } from "../utils/geo.js";
import { getIO } from "../socket/index.js";

export const PICKUP_BUFFER = 4;
export const ACCEPT_WAIT = 2;
const DEFAULT_PREP = 15;
const ROAD_FACTOR = 1.3;
const SPEED_KMH = 20;
const CACHE_MS = 5 * 60 * 1000;

const prepCache = new Map(); // restaurantId -> { value, samples, at }

const median = (arr) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export const travel = (a, b) => (a && b ? ((haversineKm(a, b) * ROAD_FACTOR) / SPEED_KMH) * 60 : 0);

const minutesSince = (date) => (date ? (Date.now() - new Date(date).getTime()) / 60000 : 0);

const restaurantId = (r) => String(r?._id || r);

// Median of (readyAt - acceptedAt) over the last 50 delivered orders; 15 if fewer than 5 samples.
export async function prepMedian(restaurant) {
  const id = restaurantId(restaurant);
  const hit = prepCache.get(id);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit;
  const orders = await Order.find({ restaurant: id, status: "DELIVERED", acceptedAt: { $ne: null }, readyAt: { $ne: null } })
    .sort({ deliveredAt: -1 })
    .limit(50)
    .select("acceptedAt readyAt")
    .lean();
  const samples = orders.map((o) => (o.readyAt - o.acceptedAt) / 60000).filter((m) => m > 0);
  const entry = { value: samples.length >= 5 ? median(samples) : DEFAULT_PREP, samples: samples.length, at: Date.now() };
  prepCache.set(id, entry);
  return entry;
}

export async function loadPenalty(restaurant) {
  const count = await Order.countDocuments({ restaurant: restaurantId(restaurant), status: { $in: ["ACCEPTED", "PREPARING"] } });
  return { count, minutes: 2 * Math.max(0, count - 3) };
}

export const toRange = (minutes) => {
  const m = Math.max(0, Math.round(minutes));
  return { minutes: m, low: Math.round(m * 0.9), high: Math.round(m * 1.15) };
};

// Browse ETA: prep + load + pickup buffer + travel(restaurant, customer)
export async function estimateForRestaurant(restaurant, customerPoint) {
  const [prep, load] = await Promise.all([prepMedian(restaurant), loadPenalty(restaurant)]);
  const t = travel(fromPoint(restaurant.location), customerPoint);
  const minutes = prep.value + load.minutes + PICKUP_BUFFER + t;
  return {
    ...toRange(minutes),
    breakdown: {
      prep: Math.round(prep.value),
      prepSamples: prep.samples,
      load: load.minutes,
      activeOrders: load.count,
      pickup: PICKUP_BUFFER,
      travel: Math.round(t),
      distanceKm: Math.round(haversineKm(fromPoint(restaurant.location), customerPoint) * 10) / 10,
    },
  };
}

// order.restaurant must be populated (needs location). driverPoint overrides the stored driver location.
export async function estimateForOrder(order, driverPoint = null) {
  const restaurant = order.restaurant;
  const restPt = fromPoint(restaurant.location);
  const custPt = fromPoint(order.deliveryLocation);

  let driverPt = driverPoint;
  if (!driverPt && order.driver) {
    const driverId = order.driver._id || order.driver;
    const d = await User.findById(driverId).select("location").lean();
    driverPt = fromPoint(d?.location);
  }

  let minutes = 0;
  switch (order.status) {
    case "PLACED": {
      const est = await estimateForRestaurant(restaurant, custPt);
      minutes = ACCEPT_WAIT + est.minutes;
      break;
    }
    case "ACCEPTED":
    case "PREPARING": {
      const [prep, load] = await Promise.all([prepMedian(restaurant), loadPenalty(restaurant)]);
      minutes = Math.max(prep.value - minutesSince(order.acceptedAt), 2) + load.minutes + PICKUP_BUFFER + travel(restPt, custPt);
      break;
    }
    case "READY":
      minutes = (order.driver && driverPt ? travel(driverPt, restPt) : 5) + travel(restPt, custPt);
      break;
    case "PICKED_UP":
      minutes = Math.max(travel(driverPt || restPt, custPt), 1);
      break;
    default:
      minutes = 0;
  }
  return toRange(minutes);
}

// Recompute, persist and broadcast an order's ETA.
export async function refreshEta(order, driverPoint = null) {
  if (!order.restaurant?.location) await order.populate("restaurant");
  const eta = await estimateForOrder(order, driverPoint);
  order.eta = { ...eta, updatedAt: new Date() };
  await Order.updateOne({ _id: order._id }, { eta: order.eta });
  getIO()?.to(`order:${order._id}`).emit("order:eta", { orderId: String(order._id), ...eta });
  return eta;
}

export const clearPrepCache = () => prepCache.clear();
