import { z } from "zod";
import User from "../models/User.js";
import Order from "../models/Order.js";
import { fromPoint, toPoint } from "../models/common.js";
import { HttpError } from "../middleware/errorHandler.js";
import { listOffers } from "../services/assignment.js";
import { refreshEta } from "../services/eta.js";
import { emitOrderUpdated, loadOrder, serializeOrder } from "../services/orderView.js";
import { getIO } from "../socket/index.js";
import { DEMO_CENTER } from "../utils/geo.js";

export const onlineSchema = z.object({
  isOnline: z.boolean(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export async function setOnline(req, res) {
  const { isOnline, lat, lng } = req.body;
  const update = { isOnline };
  if (lat != null && lng != null) update.location = toPoint(lat, lng);
  const user = await User.findByIdAndUpdate(req.user.id, update, { new: true });
  const io = getIO();
  if (io) {
    if (isOnline) io.in(`user:${req.user.id}`).socketsJoin("drivers");
    else io.in(`user:${req.user.id}`).socketsLeave("drivers");
  }
  res.json({ user: user.toPublic() });
}

export async function offers(req, res) {
  const user = await User.findById(req.user.id);
  const pt = fromPoint(user.location) || DEMO_CENTER;
  res.json({ offers: user.isOnline ? await listOffers(pt) : [], isOnline: user.isOnline });
}

export async function accept(req, res) {
  const busy = await Order.exists({ driver: req.user.id, status: { $in: ["READY", "PICKED_UP"] } });
  if (busy) throw new HttpError(409, "Finish your current delivery first");

  // Atomic claim: only one driver can win.
  const order = await Order.findOneAndUpdate(
    { _id: req.params.orderId, status: "READY", driver: null },
    { driver: req.user.id },
    { new: true }
  ).populate("restaurant");
  if (!order) throw new HttpError(409, "Already taken");

  getIO()?.to("drivers").emit("offer:taken", { orderId: String(order._id) });
  await refreshEta(order);
  await emitOrderUpdated(order._id);
  const full = await loadOrder(order._id);
  res.json({ order: serializeOrder(full, req.user) });
}
