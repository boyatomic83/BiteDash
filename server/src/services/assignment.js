import Restaurant from "../models/Restaurant.js";
import Order from "../models/Order.js";
import { fromPoint } from "../models/common.js";
import { haversineKm } from "../utils/geo.js";
import { getIO } from "../socket/index.js";

export const OFFER_RADIUS_KM = 6;

export const driverFee = (tripKm) => Math.round(30 + tripKm * 8);

export function toOffer(order, driverPt = null) {
  const restPt = fromPoint(order.restaurant.location);
  const custPt = fromPoint(order.deliveryLocation);
  const tripKm = haversineKm(restPt, custPt);
  return {
    orderId: String(order._id),
    restaurant: { name: order.restaurant.name, address: order.restaurant.address, position: restPt, cuisine: order.restaurant.cuisine },
    deliveryAddress: order.deliveryAddress,
    distanceKm: Math.round((driverPt ? haversineKm(driverPt, restPt) : tripKm) * 10) / 10,
    tripKm: Math.round(tripKm * 10) / 10,
    fee: driverFee(tripKm),
    itemCount: order.items.reduce((s, i) => s + i.qty, 0),
    total: order.total,
    isGroup: !!order.group,
    readyAt: order.readyAt,
  };
}

export async function offerToDrivers(order) {
  if (!order.restaurant?.location) await order.populate("restaurant");
  getIO()?.to("drivers").emit("offer:new", toOffer(order));
}

// READY orders with no driver whose restaurant is within 6 km of the driver.
export async function listOffers(driverPt) {
  const nearby = await Restaurant.find({
    location: { $near: { $geometry: { type: "Point", coordinates: [driverPt.lng, driverPt.lat] }, $maxDistance: OFFER_RADIUS_KM * 1000 } },
  }).select("_id");
  const orders = await Order.find({ status: "READY", driver: null, restaurant: { $in: nearby.map((r) => r._id) } })
    .populate("restaurant", "name address location cuisine")
    .sort({ readyAt: 1 });
  return orders.map((o) => toOffer(o, driverPt));
}
